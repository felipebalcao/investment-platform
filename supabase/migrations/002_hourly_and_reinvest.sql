-- ============================================================
-- ROBOINVEST — Migration 002
-- 1. Rendimento horário (diário ÷ 24, cron a cada hora)
-- 2. Reinvestir saldo_rendimento
-- Execute no SQL Editor do Supabase
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Adiciona coluna hora_referencia em daily_profits
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.daily_profits
  ADD COLUMN IF NOT EXISTS hora_referencia SMALLINT NOT NULL DEFAULT 0;

-- Remove unique constraint antiga (por dia)
ALTER TABLE public.daily_profits
  DROP CONSTRAINT IF EXISTS daily_profits_investment_id_data_referencia_key;

-- Nova unique constraint (por hora)
ALTER TABLE public.daily_profits
  DROP CONSTRAINT IF EXISTS daily_profits_investment_hora_unique;
ALTER TABLE public.daily_profits
  ADD CONSTRAINT daily_profits_investment_hora_unique
  UNIQUE (investment_id, data_referencia, hora_referencia);

-- ────────────────────────────────────────────────────────────
-- 2. FUNÇÃO: calcular rendimentos horários
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.calcular_rendimentos_horarios()
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_hoje            DATE    := CURRENT_DATE;
  v_hora            SMALLINT := EXTRACT(HOUR FROM NOW())::SMALLINT;
  v_investment      RECORD;
  v_percentual_hora NUMERIC(10,8);
  v_rendimento      NUMERIC(15,2);
  v_total_credito   NUMERIC := 0;
  v_total_invest    INTEGER := 0;
BEGIN
  FOR v_investment IN
    SELECT i.id, i.user_id, i.valor_investido, i.rendimento_diario_percentual,
           r.nome AS robot_nome
    FROM public.investments i
    JOIN public.robots r ON r.id = i.robot_id
    WHERE i.status = 'ativo'
  LOOP
    -- Evita duplicidade por hora
    IF EXISTS (
      SELECT 1 FROM public.daily_profits
      WHERE investment_id = v_investment.id
        AND data_referencia = v_hoje
        AND hora_referencia = v_hora
    ) THEN
      CONTINUE;
    END IF;

    -- Percentual horário = percentual diário / 24
    v_percentual_hora := v_investment.rendimento_diario_percentual / 24.0;
    v_rendimento      := ROUND(v_investment.valor_investido * v_percentual_hora, 2);

    INSERT INTO public.daily_profits
      (investment_id, user_id, data_referencia, hora_referencia, percentual_aplicado, valor_rendimento)
    VALUES
      (v_investment.id, v_investment.user_id, v_hoje, v_hora, v_percentual_hora, v_rendimento);

    UPDATE public.profiles
    SET saldo_rendimento = saldo_rendimento + v_rendimento
    WHERE id = v_investment.user_id;

    INSERT INTO public.transactions (user_id, tipo, valor, descricao, referencia_id)
    VALUES (
      v_investment.user_id,
      'rendimento_diario',
      v_rendimento,
      'Rendimento horário — ' || v_investment.robot_nome
        || ' (' || v_hoje || ' ' || LPAD(v_hora::TEXT, 2, '0') || 'h)',
      v_investment.id::TEXT
    );

    v_total_credito := v_total_credito + v_rendimento;
    v_total_invest  := v_total_invest + 1;
  END LOOP;

  RETURN json_build_object(
    'success',                  true,
    'data',                     v_hoje,
    'hora',                     v_hora,
    'investimentos_processados', v_total_invest,
    'total_creditado',          v_total_credito
  );
END;
$$;

-- ────────────────────────────────────────────────────────────
-- 3. Atualiza o cron: remove diário, adiciona horário
--    (só rode se pg_cron já estiver ativo)
-- ────────────────────────────────────────────────────────────
SELECT cron.unschedule('rendimentos-diarios');

SELECT cron.schedule(
  'rendimentos-horarios',
  '0 * * * *',   -- todo início de hora (ex: 00:00, 01:00, 02:00...)
  'SELECT public.calcular_rendimentos_horarios()'
);

-- ────────────────────────────────────────────────────────────
-- 4. FUNÇÃO: realizar_investimento — agora aceita fonte
--    p_fonte: 'disponivel' (padrão) ou 'rendimento'
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.realizar_investimento(
  p_robot_id  INTEGER,
  p_valor     NUMERIC,
  p_fonte     TEXT DEFAULT 'disponivel'
)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_user_id       UUID;
  v_profile       public.profiles%ROWTYPE;
  v_robot         public.robots%ROWTYPE;
  v_liberacao     TIMESTAMPTZ;
  v_investment_id UUID;
  v_saldo_usado   NUMERIC;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Usuário não autenticado');
  END IF;

  IF p_valor <= 0 THEN
    RETURN json_build_object('success', false, 'error', 'Valor deve ser maior que zero');
  END IF;

  IF p_fonte NOT IN ('disponivel', 'rendimento') THEN
    RETURN json_build_object('success', false, 'error', 'Fonte inválida');
  END IF;

  -- Lock no perfil para evitar race condition
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Perfil não encontrado');
  END IF;

  -- Valida saldo conforme a fonte
  IF p_fonte = 'disponivel' THEN
    v_saldo_usado := v_profile.saldo_disponivel;
  ELSE
    v_saldo_usado := v_profile.saldo_rendimento;
  END IF;

  IF v_saldo_usado < p_valor THEN
    RETURN json_build_object('success', false, 'error',
      CASE p_fonte
        WHEN 'disponivel' THEN 'Saldo disponível insuficiente'
        ELSE 'Saldo de rendimento insuficiente'
      END
    );
  END IF;

  -- Busca robô
  SELECT * INTO v_robot FROM public.robots WHERE id = p_robot_id AND ativo = TRUE;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Robô não encontrado ou inativo');
  END IF;

  v_liberacao := NOW() + (v_robot.prazo_dias || ' days')::INTERVAL;

  -- Cria investimento
  INSERT INTO public.investments
    (user_id, robot_id, valor_investido, rendimento_diario_percentual, data_liberacao_saque)
  VALUES
    (v_user_id, p_robot_id, p_valor, v_robot.rendimento_diario, v_liberacao)
  RETURNING id INTO v_investment_id;

  -- Desconta do saldo correto
  IF p_fonte = 'disponivel' THEN
    UPDATE public.profiles
    SET saldo_disponivel = saldo_disponivel - p_valor
    WHERE id = v_user_id;
  ELSE
    UPDATE public.profiles
    SET saldo_rendimento = saldo_rendimento - p_valor
    WHERE id = v_user_id;
  END IF;

  -- Registra transação
  INSERT INTO public.transactions (user_id, tipo, valor, descricao, referencia_id)
  VALUES (
    v_user_id,
    'investimento',
    p_valor,
    'Investimento no ' || v_robot.nome
      || CASE p_fonte WHEN 'rendimento' THEN ' (via saldo de rendimento)' ELSE '' END,
    v_investment_id::TEXT
  );

  RETURN json_build_object(
    'success',        true,
    'investment_id',  v_investment_id,
    'data_liberacao', v_liberacao,
    'fonte',          p_fonte
  );
END;
$$;

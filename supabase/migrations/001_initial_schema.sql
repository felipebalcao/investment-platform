-- ============================================================
-- ROBOINVEST — Schema Inicial
-- Execute este arquivo no SQL Editor do Supabase
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. TABELA: profiles
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id                UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email             TEXT        NOT NULL,
  saldo_disponivel  NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  saldo_rendimento  NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- 2. TABELA: robots
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.robots (
  id                  SERIAL      PRIMARY KEY,
  nome                TEXT        NOT NULL,
  rendimento_diario   NUMERIC(5,4) NOT NULL,  -- ex: 0.0200 = 2%
  prazo_dias          INTEGER     NOT NULL,
  ativo               BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- 3. TABELA: investments
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.investments (
  id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  robot_id                    INTEGER     NOT NULL REFERENCES public.robots(id),
  valor_investido             NUMERIC(15,2) NOT NULL,
  rendimento_diario_percentual NUMERIC(5,4) NOT NULL,
  data_inicio                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data_liberacao_saque        TIMESTAMPTZ NOT NULL,
  status                      TEXT        NOT NULL DEFAULT 'ativo'
                                CHECK (status IN ('ativo', 'sacado')),
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- 4. TABELA: daily_profits
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.daily_profits (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  investment_id       UUID        NOT NULL REFERENCES public.investments(id) ON DELETE CASCADE,
  user_id             UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  data_referencia     DATE        NOT NULL,
  percentual_aplicado NUMERIC(5,4) NOT NULL,
  valor_rendimento    NUMERIC(15,2) NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Garante que não há duplicidade de rendimento por investimento por dia
  UNIQUE (investment_id, data_referencia)
);

-- ────────────────────────────────────────────────────────────
-- 5. TABELA: transactions
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.transactions (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tipo          TEXT        NOT NULL
                  CHECK (tipo IN ('bonus_inicial','investimento','rendimento_diario','saque_investimento')),
  valor         NUMERIC(15,2) NOT NULL,
  descricao     TEXT,
  referencia_id TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- 6. ÍNDICES
-- ────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_investments_user_id     ON public.investments(user_id);
CREATE INDEX IF NOT EXISTS idx_investments_status      ON public.investments(status);
CREATE INDEX IF NOT EXISTS idx_daily_profits_user_id   ON public.daily_profits(user_id);
CREATE INDEX IF NOT EXISTS idx_daily_profits_data      ON public.daily_profits(data_referencia);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id    ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON public.transactions(created_at DESC);

-- ────────────────────────────────────────────────────────────
-- 7. TRIGGER: atualiza updated_at em profiles
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ────────────────────────────────────────────────────────────
-- 8. TRIGGER: cria profile + bônus inicial ao novo usuário
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  bonus NUMERIC := 1000.00;
BEGIN
  -- Cria o perfil com saldo inicial
  INSERT INTO public.profiles (id, email, saldo_disponivel, saldo_rendimento)
  VALUES (NEW.id, NEW.email, bonus, 0.00);

  -- Registra a transação de bônus inicial
  INSERT INTO public.transactions (user_id, tipo, valor, descricao)
  VALUES (NEW.id, 'bonus_inicial', bonus, 'Bônus de boas-vindas ao criar conta');

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ────────────────────────────────────────────────────────────
-- 9. SEED: 5 robôs padrão
-- ────────────────────────────────────────────────────────────
INSERT INTO public.robots (nome, rendimento_diario, prazo_dias) VALUES
  ('Robô Alpha',   0.0200, 20),
  ('Robô Beta',    0.0250, 25),
  ('Robô Gamma',   0.0300, 30),
  ('Robô Delta',   0.0350, 35),
  ('Robô Omega',   0.0400, 45)
ON CONFLICT DO NOTHING;

-- ────────────────────────────────────────────────────────────
-- 10. FUNÇÃO: realizar investimento (chamada via RPC)
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.realizar_investimento(
  p_robot_id   INTEGER,
  p_valor      NUMERIC
)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_user_id       UUID;
  v_profile       public.profiles%ROWTYPE;
  v_robot         public.robots%ROWTYPE;
  v_liberacao     TIMESTAMPTZ;
  v_investment_id UUID;
BEGIN
  -- Obtém o usuário autenticado
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Usuário não autenticado');
  END IF;

  -- Valida valor mínimo
  IF p_valor <= 0 THEN
    RETURN json_build_object('success', false, 'error', 'Valor deve ser maior que zero');
  END IF;

  -- Busca perfil com lock para evitar race condition
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Perfil não encontrado');
  END IF;

  -- Valida saldo disponível
  IF v_profile.saldo_disponivel < p_valor THEN
    RETURN json_build_object('success', false, 'error', 'Saldo disponível insuficiente');
  END IF;

  -- Busca robô
  SELECT * INTO v_robot FROM public.robots WHERE id = p_robot_id AND ativo = TRUE;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Robô não encontrado ou inativo');
  END IF;

  -- Calcula data de liberação para saque
  v_liberacao := NOW() + (v_robot.prazo_dias || ' days')::INTERVAL;

  -- Cria o investimento
  INSERT INTO public.investments
    (user_id, robot_id, valor_investido, rendimento_diario_percentual, data_liberacao_saque)
  VALUES
    (v_user_id, p_robot_id, p_valor, v_robot.rendimento_diario, v_liberacao)
  RETURNING id INTO v_investment_id;

  -- Desconta o saldo disponível
  UPDATE public.profiles
  SET saldo_disponivel = saldo_disponivel - p_valor
  WHERE id = v_user_id;

  -- Registra transação
  INSERT INTO public.transactions (user_id, tipo, valor, descricao, referencia_id)
  VALUES (
    v_user_id,
    'investimento',
    p_valor,
    'Investimento no ' || v_robot.nome,
    v_investment_id::TEXT
  );

  RETURN json_build_object(
    'success', true,
    'investment_id', v_investment_id,
    'data_liberacao', v_liberacao
  );
END;
$$;

-- ────────────────────────────────────────────────────────────
-- 11. FUNÇÃO: resgatar investimento (chamada via RPC)
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.resgatar_investimento(
  p_investment_id UUID
)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_user_id   UUID;
  v_investment public.investments%ROWTYPE;
  v_robot_nome TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Usuário não autenticado');
  END IF;

  -- Busca investimento com lock
  SELECT * INTO v_investment
  FROM public.investments
  WHERE id = p_investment_id AND user_id = v_user_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Investimento não encontrado');
  END IF;

  IF v_investment.status = 'sacado' THEN
    RETURN json_build_object('success', false, 'error', 'Investimento já foi resgatado');
  END IF;

  IF NOW() < v_investment.data_liberacao_saque THEN
    RETURN json_build_object('success', false, 'error', 'Prazo mínimo ainda não atingido');
  END IF;

  -- Obtém nome do robô
  SELECT nome INTO v_robot_nome FROM public.robots WHERE id = v_investment.robot_id;

  -- Devolve o valor ao saldo disponível
  UPDATE public.profiles
  SET saldo_disponivel = saldo_disponivel + v_investment.valor_investido
  WHERE id = v_user_id;

  -- Marca investimento como sacado
  UPDATE public.investments
  SET status = 'sacado'
  WHERE id = p_investment_id;

  -- Registra transação
  INSERT INTO public.transactions (user_id, tipo, valor, descricao, referencia_id)
  VALUES (
    v_user_id,
    'saque_investimento',
    v_investment.valor_investido,
    'Resgate do ' || v_robot_nome,
    p_investment_id::TEXT
  );

  RETURN json_build_object('success', true, 'valor_resgatado', v_investment.valor_investido);
END;
$$;

-- ────────────────────────────────────────────────────────────
-- 12. FUNÇÃO: calcular rendimentos diários (chamada pelo cron)
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.calcular_rendimentos_diarios()
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_hoje          DATE := CURRENT_DATE;
  v_investment    RECORD;
  v_rendimento    NUMERIC(15,2);
  v_total_credito NUMERIC := 0;
  v_total_invest  INTEGER := 0;
BEGIN
  -- Percorre todos os investimentos ativos
  FOR v_investment IN
    SELECT i.id, i.user_id, i.valor_investido, i.rendimento_diario_percentual,
           r.nome AS robot_nome
    FROM public.investments i
    JOIN public.robots r ON r.id = i.robot_id
    WHERE i.status = 'ativo'
  LOOP
    -- Verifica se já foi creditado hoje (evita duplicidade)
    IF EXISTS (
      SELECT 1 FROM public.daily_profits
      WHERE investment_id = v_investment.id AND data_referencia = v_hoje
    ) THEN
      CONTINUE;
    END IF;

    -- Calcula rendimento
    v_rendimento := ROUND(v_investment.valor_investido * v_investment.rendimento_diario_percentual, 2);

    -- Insere em daily_profits
    INSERT INTO public.daily_profits
      (investment_id, user_id, data_referencia, percentual_aplicado, valor_rendimento)
    VALUES
      (v_investment.id, v_investment.user_id, v_hoje,
       v_investment.rendimento_diario_percentual, v_rendimento);

    -- Credita no saldo de rendimento do usuário
    UPDATE public.profiles
    SET saldo_rendimento = saldo_rendimento + v_rendimento
    WHERE id = v_investment.user_id;

    -- Registra transação
    INSERT INTO public.transactions (user_id, tipo, valor, descricao, referencia_id)
    VALUES (
      v_investment.user_id,
      'rendimento_diario',
      v_rendimento,
      'Rendimento diário do ' || v_investment.robot_nome || ' (' || v_hoje || ')',
      v_investment.id::TEXT
    );

    v_total_credito := v_total_credito + v_rendimento;
    v_total_invest  := v_total_invest + 1;
  END LOOP;

  RETURN json_build_object(
    'success', true,
    'data', v_hoje,
    'investimentos_processados', v_total_invest,
    'total_creditado', v_total_credito
  );
END;
$$;

-- ────────────────────────────────────────────────────────────
-- 13. ROW LEVEL SECURITY (RLS)
-- ────────────────────────────────────────────────────────────

-- profiles
ALTER TABLE public.profiles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_profits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.robots        ENABLE ROW LEVEL SECURITY;

-- profiles: usuário lê e edita apenas o próprio perfil
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- robots: todos autenticados podem ler
DROP POLICY IF EXISTS "robots_select_all" ON public.robots;
CREATE POLICY "robots_select_all" ON public.robots
  FOR SELECT USING (auth.role() = 'authenticated');

-- investments: usuário acessa apenas os próprios
DROP POLICY IF EXISTS "investments_select_own" ON public.investments;
CREATE POLICY "investments_select_own" ON public.investments
  FOR SELECT USING (auth.uid() = user_id);

-- daily_profits: usuário acessa apenas os próprios
DROP POLICY IF EXISTS "daily_profits_select_own" ON public.daily_profits;
CREATE POLICY "daily_profits_select_own" ON public.daily_profits
  FOR SELECT USING (auth.uid() = user_id);

-- transactions: usuário acessa apenas as próprias
DROP POLICY IF EXISTS "transactions_select_own" ON public.transactions;
CREATE POLICY "transactions_select_own" ON public.transactions
  FOR SELECT USING (auth.uid() = user_id);

-- ────────────────────────────────────────────────────────────
-- 14. CRON JOB — Rendimentos diários à meia-noite (BRT = UTC-3)
-- Requer extensão pg_cron (habilitada no painel do Supabase)
-- ────────────────────────────────────────────────────────────
-- No Supabase: Database > Extensions > habilitar pg_cron
-- Depois execute:
/*
SELECT cron.schedule(
  'rendimentos-diarios',
  '0 3 * * *',   -- 03:00 UTC = 00:00 BRT
  'SELECT public.calcular_rendimentos_diarios()'
);
*/

-- ────────────────────────────────────────────────────────────
-- 15. CONSULTAS ÚTEIS PARA DASHBOARD
-- ────────────────────────────────────────────────────────────

-- Saldo consolidado do usuário (saldo_investido calculado dinamicamente):
/*
SELECT
  p.saldo_disponivel,
  p.saldo_rendimento,
  COALESCE(SUM(i.valor_investido) FILTER (WHERE i.status = 'ativo'), 0) AS saldo_investido,
  p.saldo_disponivel + p.saldo_rendimento
    + COALESCE(SUM(i.valor_investido) FILTER (WHERE i.status = 'ativo'), 0) AS total_geral
FROM public.profiles p
LEFT JOIN public.investments i ON i.user_id = p.id
WHERE p.id = auth.uid()
GROUP BY p.id;
*/

-- Investimentos ativos com status de liberação:
/*
SELECT
  i.id,
  r.nome AS robot,
  i.valor_investido,
  i.rendimento_diario_percentual * 100 AS rendimento_pct,
  i.data_inicio,
  i.data_liberacao_saque,
  CASE WHEN NOW() >= i.data_liberacao_saque THEN 'Liberado' ELSE 'Bloqueado' END AS status_saque,
  GREATEST(0, EXTRACT(DAY FROM (i.data_liberacao_saque - NOW()))::INTEGER) AS dias_restantes
FROM public.investments i
JOIN public.robots r ON r.id = i.robot_id
WHERE i.user_id = auth.uid() AND i.status = 'ativo'
ORDER BY i.data_inicio DESC;
*/

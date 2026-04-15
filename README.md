# RoboInvest — Plataforma de Investimentos com Robôs

MVP completo com Supabase + React + TypeScript + Tailwind CSS.

---

## Stack

| Camada    | Tecnologia                             |
|-----------|----------------------------------------|
| Frontend  | React 18, TypeScript, Vite             |
| Estilo    | Tailwind CSS v3                        |
| Ícones    | Lucide React                           |
| Rotas     | React Router DOM v6                    |
| Backend   | Supabase (Auth + PostgreSQL)           |
| Agendador | pg_cron (nativo Supabase) ou Edge Fn   |

---

## Estrutura de Arquivos

```
investment-platform/
├── src/
│   ├── components/
│   │   ├── auth/                   # (reservado para futuro)
│   │   ├── dashboard/
│   │   │   ├── BalanceCards.tsx    # Cards de saldo
│   │   │   ├── ActiveInvestments.tsx # Lista de investimentos ativos
│   │   │   └── RobotCard.tsx       # Card visual de cada robô
│   │   └── shared/
│   │       ├── Layout.tsx          # Layout com navbar
│   │       ├── Navbar.tsx          # Navegação principal
│   │       └── Spinner.tsx         # Loading
│   ├── lib/
│   │   ├── supabase.ts             # Client Supabase
│   │   ├── auth.ts                 # signIn / signUp / signOut
│   │   ├── AuthContext.tsx         # Context global de autenticação
│   │   └── investments.ts          # Todas as queries de investimento
│   ├── pages/
│   │   ├── Login.tsx
│   │   ├── Register.tsx
│   │   ├── Dashboard.tsx           # Saldos + investimentos ativos
│   │   ├── Robots.tsx              # Lista e comparativo dos robôs
│   │   ├── Invest.tsx              # Formulário de investimento
│   │   └── History.tsx             # Extrato de transações
│   ├── types/index.ts              # Tipos TypeScript
│   ├── App.tsx                     # Roteamento
│   ├── main.tsx
│   └── index.css
├── supabase/
│   ├── migrations/
│   │   └── 001_initial_schema.sql  # SQL completo (tabelas, funções, RLS, cron)
│   └── functions/
│       └── daily-profits/
│           └── index.ts            # Edge Function alternativa ao pg_cron
├── .env.example
├── package.json
├── tailwind.config.js
├── vite.config.ts
└── tsconfig.json
```

---

## Como rodar localmente

### Pré-requisitos
- Node.js 18+
- Conta no [Supabase](https://supabase.com) (gratuita)

### 1. Criar projeto no Supabase

1. Acesse [supabase.com](https://supabase.com) e crie um projeto
2. Vá em **Project Settings > API** e copie:
   - `Project URL`
   - `anon public key`

### 2. Configurar variáveis de ambiente

```bash
cp .env.example .env
```

Edite `.env` e preencha:
```
VITE_SUPABASE_URL=https://SEU_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=sua_anon_key_aqui
```

### 3. Executar o SQL no Supabase

1. Acesse o painel do Supabase
2. Vá em **SQL Editor**
3. Cole e execute o conteúdo completo de `supabase/migrations/001_initial_schema.sql`

Isso irá criar:
- Todas as tabelas
- Triggers automáticos (criação de perfil + bônus ao cadastrar)
- Row Level Security (RLS)
- 5 robôs padrão
- Funções RPC (`realizar_investimento`, `resgatar_investimento`, `calcular_rendimentos_diarios`)

### 4. Configurar e-mail no Supabase (opcional)

Para desabilitar a confirmação de e-mail (facilita testes):
- **Authentication > Settings > Email Auth**
- Desabilite "Enable email confirmations"

### 5. Instalar dependências e rodar

```bash
npm install
npm run dev
```

Acesse: `http://localhost:5173`

---

## Configurar o Cron de Rendimentos Diários

### Opção A: pg_cron (recomendado)

No painel Supabase:
1. **Database > Extensions** → habilite `pg_cron`
2. **SQL Editor** → execute:

```sql
SELECT cron.schedule(
  'rendimentos-diarios',
  '0 3 * * *',
  'SELECT public.calcular_rendimentos_diarios()'
);
```

> `0 3 * * *` = todos os dias às 03:00 UTC = meia-noite no horário de Brasília (UTC-3)

Para verificar os jobs agendados:
```sql
SELECT * FROM cron.job;
```

Para remover o job:
```sql
SELECT cron.unschedule('rendimentos-diarios');
```

### Opção B: Edge Function via HTTP

Útil para testar ou acionar manualmente:

```bash
curl -X POST https://<PROJECT_ID>.supabase.co/functions/v1/daily-profits \
  -H "Authorization: Bearer <SERVICE_ROLE_KEY>"
```

---

## Fluxo de Uso

```
Cadastro → Perfil criado automaticamente com R$ 1.000,00
    ↓
Login → Dashboard com saldos
    ↓
Robôs → Ver e comparar os 5 robôs
    ↓
Investir → Escolher robô + valor → Confirmar
    ↓
Dashboard → Ver investimento ativo com prazo e status
    ↓
[todo dia à meia-noite] → Rendimento creditado em saldo_rendimento
    ↓
Após prazo mínimo → Botão "Resgatar" ativado → Valor volta ao saldo disponível
    ↓
Histórico → Ver todas as transações
```

---

## Regras de Negócio Implementadas

| Regra | Implementação |
|-------|--------------|
| Bônus de R$ 1.000 ao cadastrar | Trigger `on_auth_user_created` |
| Validação de saldo | Função RPC `realizar_investimento` com `FOR UPDATE` lock |
| Separação de saldos | Campos separados: `saldo_disponivel`, `saldo_rendimento` |
| Bloqueio de saque antes do prazo | Verificação de `data_liberacao_saque` na RPC |
| Anti-duplicidade de rendimento | `UNIQUE (investment_id, data_referencia)` em `daily_profits` |
| RLS por usuário | Policies `auth.uid() = user_id` em todas as tabelas |
| Lógica crítica no backend | Tudo via RPCs (SECURITY DEFINER) — frontend não manipula saldo diretamente |

---

## Sugestões de Melhoria Futura (pós-MVP)

### Funcionais
- [ ] Sacar saldo de rendimento para saldo disponível
- [ ] Múltiplos investimentos no mesmo robô
- [ ] Reinvestimento automático dos rendimentos
- [ ] Relatórios de performance por período
- [ ] Notificações (e-mail/push) ao liberar saque

### Técnicas
- [ ] Testes automatizados com Vitest + Testing Library
- [ ] Paginação no histórico de transações
- [ ] Cache de dados com React Query / TanStack Query
- [ ] Internacionalização (i18n)
- [ ] Deploy CI/CD com GitHub Actions + Vercel/Netlify
- [ ] Supabase Realtime para atualização automática dos saldos
- [ ] Rate limiting nas RPCs para evitar abuso

### Segurança
- [ ] 2FA para contas com saldo alto
- [ ] Auditoria de sessões (IP, device)
- [ ] Alertas de atividade suspeita

---

## Consultas SQL Úteis

```sql
-- Saldo consolidado de um usuário
SELECT
  p.saldo_disponivel,
  p.saldo_rendimento,
  COALESCE(SUM(i.valor_investido) FILTER (WHERE i.status = 'ativo'), 0) AS saldo_investido
FROM profiles p
LEFT JOIN investments i ON i.user_id = p.id
WHERE p.id = '<USER_ID>'
GROUP BY p.id;

-- Rendimentos por dia (últimos 30 dias)
SELECT data_referencia, SUM(valor_rendimento) AS total
FROM daily_profits
WHERE user_id = '<USER_ID>'
  AND data_referencia >= CURRENT_DATE - 30
GROUP BY data_referencia
ORDER BY data_referencia DESC;

-- Todos os investimentos ativos com dias restantes
SELECT
  r.nome, i.valor_investido,
  i.rendimento_diario_percentual * 100 AS pct,
  GREATEST(0, EXTRACT(DAY FROM (i.data_liberacao_saque - NOW()))::INT) AS dias_restantes
FROM investments i
JOIN robots r ON r.id = i.robot_id
WHERE i.status = 'ativo'
ORDER BY dias_restantes;
```

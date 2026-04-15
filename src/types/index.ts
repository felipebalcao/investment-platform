export interface Profile {
  id: string
  email: string
  saldo_disponivel: number
  saldo_rendimento: number
  created_at: string
  updated_at: string
}

export interface Robot {
  id: number
  nome: string
  rendimento_diario: number   // ex: 0.02 = 2%
  prazo_dias: number
  ativo: boolean
  created_at: string
}

export interface Investment {
  id: string
  user_id: string
  robot_id: number
  valor_investido: number
  rendimento_diario_percentual: number
  data_inicio: string
  data_liberacao_saque: string
  status: 'ativo' | 'sacado'
  created_at: string
  // joined
  robot?: Robot
}

export interface DailyProfit {
  id: string
  investment_id: string
  user_id: string
  data_referencia: string
  percentual_aplicado: number
  valor_rendimento: number
  created_at: string
}

export interface Transaction {
  id: string
  user_id: string
  tipo: 'bonus_inicial' | 'investimento' | 'rendimento_diario' | 'saque_investimento'
  valor: number
  descricao: string | null
  referencia_id: string | null
  created_at: string
}

export interface DashboardSummary {
  saldo_disponivel: number
  saldo_rendimento: number
  saldo_investido: number
  total_geral: number
}

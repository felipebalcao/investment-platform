import { supabase } from './supabase'
import type { Investment, Robot, Transaction, DashboardSummary } from '../types'

// ─── Robôs ───────────────────────────────────────────────────────────────────

export async function fetchRobots(): Promise<Robot[]> {
  const { data, error } = await supabase
    .from('robots')
    .select('*')
    .eq('ativo', true)
    .order('id')
  if (error) throw new Error(error.message)
  return data ?? []
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export async function fetchDashboardSummary(userId: string): Promise<DashboardSummary> {
  const [profileRes, investmentsRes] = await Promise.all([
    supabase.from('profiles').select('saldo_disponivel, saldo_rendimento').eq('id', userId).single(),
    supabase.from('investments').select('valor_investido').eq('user_id', userId).eq('status', 'ativo'),
  ])

  if (profileRes.error) throw new Error(profileRes.error.message)

  const saldo_disponivel = profileRes.data.saldo_disponivel
  const saldo_rendimento = profileRes.data.saldo_rendimento
  const saldo_investido  = (investmentsRes.data ?? []).reduce((sum, i) => sum + Number(i.valor_investido), 0)
  const total_geral      = saldo_disponivel + saldo_rendimento + saldo_investido

  return { saldo_disponivel, saldo_rendimento, saldo_investido, total_geral }
}

// ─── Investimentos ───────────────────────────────────────────────────────────

export async function fetchActiveInvestments(userId: string): Promise<Investment[]> {
  const { data, error } = await supabase
    .from('investments')
    .select('*, robot:robots(*)')
    .eq('user_id', userId)
    .eq('status', 'ativo')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function realizarInvestimento(
  robotId: number,
  valor: number,
  fonte: 'disponivel' | 'rendimento' = 'disponivel'
) {
  const { data, error } = await supabase.rpc('realizar_investimento', {
    p_robot_id: robotId,
    p_valor:    valor,
    p_fonte:    fonte,
  })
  if (error) throw new Error(error.message)
  if (!data.success) throw new Error(data.error)
  return data
}

export async function resgatarInvestimento(investmentId: string) {
  const { data, error } = await supabase.rpc('resgatar_investimento', {
    p_investment_id: investmentId,
  })
  if (error) throw new Error(error.message)
  if (!data.success) throw new Error(data.error)
  return data
}

// ─── Histórico ───────────────────────────────────────────────────────────────

export async function fetchTransactions(userId: string, limit = 50): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(error.message)
  return data ?? []
}

// ─── Histórico de rendimentos horários ───────────────────────────────────────

export async function fetchEarningsHistory(userId: string, limit = 200) {
  const { data, error } = await supabase
    .from('daily_profits')
    .select(`
      id,
      data_referencia,
      hora_referencia,
      percentual_aplicado,
      valor_rendimento,
      created_at,
      investment:investments (
        valor_investido,
        robot:robots ( nome )
      )
    `)
    .eq('user_id', userId)
    .order('data_referencia', { ascending: false })
    .order('hora_referencia', { ascending: false })
    .limit(limit)
  if (error) throw new Error(error.message)
  return data ?? []
}

// ─── Disparar rendimentos manualmente (dev/admin) ─────────────────────────────

export async function triggerDailyProfits() {
  const { data, error } = await supabase.rpc('calcular_rendimentos_diarios')
  if (error) throw new Error(error.message)
  return data
}

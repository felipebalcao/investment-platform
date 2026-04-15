import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { TrendingUp } from 'lucide-react'
import Layout from '../components/shared/Layout'
import Spinner from '../components/shared/Spinner'
import BalanceCards from '../components/dashboard/BalanceCards'
import ActiveInvestments from '../components/dashboard/ActiveInvestments'
import { useAuth } from '../lib/AuthContext'
import { fetchDashboardSummary, fetchActiveInvestments } from '../lib/investments'
import type { DashboardSummary, Investment } from '../types'

export default function Dashboard() {
  const { user }                         = useAuth()
  const navigate                         = useNavigate()
  const [summary,     setSummary]        = useState<DashboardSummary | null>(null)
  const [investments, setInvestments]    = useState<Investment[]>([])
  const [loading,     setLoading]        = useState(true)
  const [error,       setError]          = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!user) return
    try {
      const [s, inv] = await Promise.all([
        fetchDashboardSummary(user.id),
        fetchActiveInvestments(user.id),
      ])
      setSummary(s)
      setInvestments(inv)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => { load() }, [load])

  return (
    <Layout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Dashboard</h1>
            <p className="text-gray-400 text-sm mt-1">Visão geral dos seus investimentos</p>
          </div>
          <button
            onClick={() => navigate('/invest')}
            className="flex items-center gap-2 bg-primary-600 hover:bg-primary-500 text-white px-4 py-2.5 rounded-xl font-semibold text-sm transition-all"
          >
            <TrendingUp className="w-4 h-4" />
            Novo investimento
          </button>
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        )}

        {error && (
          <div className="bg-red-900/40 border border-red-700 text-red-300 px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        {!loading && summary && (
          <>
            {/* Saldos */}
            <BalanceCards summary={summary} />

            {/* Investimentos Ativos */}
            <div>
              <h2 className="text-lg font-semibold text-white mb-4">
                Investimentos Ativos
                {investments.length > 0 && (
                  <span className="ml-2 text-sm bg-primary-500/20 text-primary-400 px-2 py-0.5 rounded-full">
                    {investments.length}
                  </span>
                )}
              </h2>
              <ActiveInvestments investments={investments} onRefresh={load} />
            </div>
          </>
        )}
      </div>
    </Layout>
  )
}

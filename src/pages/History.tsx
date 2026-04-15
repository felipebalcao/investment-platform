import { useEffect, useState } from 'react'
import {
  ArrowDownCircle, ArrowUpCircle, Gift, TrendingUp, ScrollText
} from 'lucide-react'
import Layout from '../components/shared/Layout'
import Spinner from '../components/shared/Spinner'
import { useAuth } from '../lib/AuthContext'
import { fetchTransactions } from '../lib/investments'
import type { Transaction } from '../types'

const TIPO_CONFIG: Record<Transaction['tipo'], { label: string; icon: React.ElementType; color: string }> = {
  bonus_inicial:      { label: 'Bônus inicial',        icon: Gift,           color: 'text-yellow-400' },
  investimento:       { label: 'Investimento',          icon: ArrowDownCircle, color: 'text-orange-400' },
  rendimento_diario:  { label: 'Rendimento diário',    icon: TrendingUp,     color: 'text-green-400'  },
  saque_investimento: { label: 'Resgate de principal', icon: ArrowUpCircle,  color: 'text-blue-400'   },
}

function fmt(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function fmtDatetime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function History() {
  const { user }                         = useAuth()
  const [transactions, setTransactions]  = useState<Transaction[]>([])
  const [loading,      setLoading]       = useState(true)
  const [error,        setError]         = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    fetchTransactions(user.id)
      .then(setTransactions)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [user])

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Extrato / Histórico</h1>
          <p className="text-gray-400 text-sm mt-1">Todas as movimentações da sua conta</p>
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

        {!loading && transactions.length === 0 && (
          <div className="bg-gray-800/50 rounded-2xl p-10 text-center text-gray-500">
            <ScrollText className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Nenhuma transação encontrada.</p>
          </div>
        )}

        {!loading && transactions.length > 0 && (
          <div className="bg-gray-900 rounded-2xl border border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-400 text-xs uppercase tracking-wider border-b border-gray-700 bg-gray-800/50">
                    <th className="px-6 py-3 text-left">Tipo</th>
                    <th className="px-6 py-3 text-left">Descrição</th>
                    <th className="px-6 py-3 text-right">Valor</th>
                    <th className="px-6 py-3 text-right">Data</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map(tx => {
                    const cfg  = TIPO_CONFIG[tx.tipo]
                    const Icon = cfg.icon
                    const isPositive = tx.tipo !== 'investimento'
                    return (
                      <tr key={tx.id} className="border-b border-gray-800 hover:bg-gray-800/30 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <Icon className={`w-4 h-4 ${cfg.color}`} />
                            <span className={`font-medium ${cfg.color}`}>{cfg.label}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-300">{tx.descricao ?? '—'}</td>
                        <td className={`px-6 py-4 text-right font-semibold ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                          {isPositive ? '+' : '-'}{fmt(tx.valor)}
                        </td>
                        <td className="px-6 py-4 text-right text-gray-400 whitespace-nowrap">
                          {fmtDatetime(tx.created_at)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}

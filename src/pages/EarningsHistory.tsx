import { useEffect, useState } from 'react'
import { TrendingUp, Clock, CalendarDays, ChevronDown, ChevronUp } from 'lucide-react'
import Layout from '../components/shared/Layout'
import Spinner from '../components/shared/Spinner'
import { useAuth } from '../lib/AuthContext'
import { fetchEarningsHistory } from '../lib/investments'

function fmt(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

type EarningRow = {
  id: string
  data_referencia: string
  hora_referencia: number
  percentual_aplicado: number
  valor_rendimento: number
  created_at: string
  investment: {
    valor_investido: number
    robot: { nome: string } | null
  } | null
}

type GroupedDay = {
  data: string
  total: number
  registros: EarningRow[]
}

function groupByDay(rows: EarningRow[]): GroupedDay[] {
  const map = new Map<string, GroupedDay>()
  for (const row of rows) {
    const key = row.data_referencia
    if (!map.has(key)) {
      map.set(key, { data: key, total: 0, registros: [] })
    }
    const group = map.get(key)!
    group.total += Number(row.valor_rendimento)
    group.registros.push(row)
  }
  return Array.from(map.values())
}

function fmtDate(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export default function EarningsHistory() {
  const { user }                    = useAuth()
  const [rows,    setRows]          = useState<EarningRow[]>([])
  const [loading, setLoading]       = useState(true)
  const [error,   setError]         = useState<string | null>(null)
  const [expanded, setExpanded]     = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!user) return
    fetchEarningsHistory(user.id)
      .then(d => setRows(d as EarningRow[]))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [user])

  const groups = groupByDay(rows)
  const totalGeral = rows.reduce((s, r) => s + Number(r.valor_rendimento), 0)

  function toggleDay(data: string) {
    setExpanded(prev => {
      const next = new Set(prev)
      next.has(data) ? next.delete(data) : next.add(data)
      return next
    })
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Histórico de Rendimentos</h1>
            <p className="text-gray-400 text-sm mt-1">Rendimentos creditados a cada hora</p>
          </div>
          {!loading && rows.length > 0 && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-2xl px-5 py-3 text-right">
              <p className="text-xs text-gray-400">Total acumulado</p>
              <p className="text-xl font-bold text-green-400">{fmt(totalGeral)}</p>
            </div>
          )}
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

        {!loading && rows.length === 0 && (
          <div className="bg-gray-800/50 rounded-2xl p-10 text-center text-gray-500">
            <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Nenhum rendimento registrado ainda.</p>
            <p className="text-sm mt-1">Os rendimentos são creditados a cada hora automaticamente.</p>
          </div>
        )}

        {/* Grupos por dia */}
        {!loading && groups.map(group => {
          const isOpen = expanded.has(group.data)
          return (
            <div key={group.data} className="bg-gray-900 rounded-2xl border border-gray-700 overflow-hidden">
              {/* Cabeçalho do dia */}
              <button
                onClick={() => toggleDay(group.data)}
                className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-800/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary-500/20 flex items-center justify-center">
                    <CalendarDays className="w-5 h-5 text-primary-400" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-white">{fmtDate(group.data)}</p>
                    <p className="text-xs text-gray-400">{group.registros.length} crédito{group.registros.length !== 1 ? 's' : ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-green-400 font-bold text-lg">{fmt(group.total)}</span>
                  {isOpen
                    ? <ChevronUp className="w-4 h-4 text-gray-400" />
                    : <ChevronDown className="w-4 h-4 text-gray-400" />
                  }
                </div>
              </button>

              {/* Linhas do dia */}
              {isOpen && (
                <div className="border-t border-gray-800">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-gray-400 text-xs uppercase tracking-wider bg-gray-800/40">
                        <th className="px-6 py-2 text-left">Hora</th>
                        <th className="px-6 py-2 text-left">Robô</th>
                        <th className="px-6 py-2 text-right">Valor Investido</th>
                        <th className="px-6 py-2 text-right">Percentual</th>
                        <th className="px-6 py-2 text-right">Rendimento</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.registros.map(row => (
                        <tr key={row.id} className="border-t border-gray-800/50 hover:bg-gray-800/20 transition-colors">
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-1.5 text-gray-300">
                              <Clock className="w-3.5 h-3.5 text-gray-500" />
                              {String(row.hora_referencia).padStart(2, '0')}:00
                            </div>
                          </td>
                          <td className="px-6 py-3 text-white font-medium">
                            {row.investment?.robot?.nome ?? '—'}
                          </td>
                          <td className="px-6 py-3 text-right text-gray-300">
                            {row.investment ? fmt(row.investment.valor_investido) : '—'}
                          </td>
                          <td className="px-6 py-3 text-right text-gray-400 text-xs">
                            {(Number(row.percentual_aplicado) * 100).toFixed(4)}%/h
                          </td>
                          <td className="px-6 py-3 text-right font-semibold text-green-400">
                            +{fmt(Number(row.valor_rendimento))}
                          </td>
                        </tr>
                      ))}
                      {/* Total do dia */}
                      <tr className="border-t border-gray-700 bg-gray-800/30">
                        <td colSpan={4} className="px-6 py-3 text-right text-gray-400 text-xs uppercase tracking-wider">
                          Total do dia
                        </td>
                        <td className="px-6 py-3 text-right font-bold text-green-400">
                          +{fmt(group.total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Layout>
  )
}

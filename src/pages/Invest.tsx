import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Bot, Calculator, CheckCircle2, Loader2, Wallet, TrendingUp } from 'lucide-react'
import Layout from '../components/shared/Layout'
import Spinner from '../components/shared/Spinner'
import { useAuth } from '../lib/AuthContext'
import { fetchRobots, fetchDashboardSummary, realizarInvestimento } from '../lib/investments'
import type { Robot } from '../types'

function fmt(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

type Fonte = 'disponivel' | 'rendimento'

export default function Invest() {
  const { user }   = useAuth()
  const navigate   = useNavigate()
  const [params]   = useSearchParams()

  const [robots,     setRobots]     = useState<Robot[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [valor,      setValor]      = useState('')
  const [fonte,      setFonte]      = useState<Fonte>('disponivel')
  const [saldoDisp,  setSaldoDisp]  = useState(0)
  const [saldoRend,  setSaldoRend]  = useState(0)
  const [loading,    setLoading]    = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error,      setError]      = useState<string | null>(null)
  const [success,    setSuccess]    = useState(false)

  useEffect(() => {
    if (!user) return
    Promise.all([fetchRobots(), fetchDashboardSummary(user.id)])
      .then(([r, s]) => {
        setRobots(r)
        setSaldoDisp(s.saldo_disponivel)
        setSaldoRend(s.saldo_rendimento)
        const preRobot = params.get('robot')
        if (preRobot) setSelectedId(Number(preRobot))
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [user, params])

  const selected    = robots.find(r => r.id === selectedId)
  const valorNum    = parseFloat(valor.replace(',', '.')) || 0
  const saldoAtivo  = fonte === 'disponivel' ? saldoDisp : saldoRend
  const rendHora    = selected ? valorNum * (selected.rendimento_diario / 24) : 0
  const rendDia     = selected ? valorNum * selected.rendimento_diario : 0
  const dataLib     = selected
    ? new Date(Date.now() + selected.prazo_dias * 86400000).toLocaleDateString('pt-BR')
    : '—'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedId || valorNum <= 0) return
    setError(null)
    setSubmitting(true)
    try {
      await realizarInvestimento(selectedId, valorNum, fonte)
      setSuccess(true)
      setTimeout(() => navigate('/dashboard'), 2000)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao realizar investimento')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Realizar Investimento</h1>
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        )}

        {success && (
          <div className="bg-green-900/40 border border-green-700 text-green-300 px-6 py-5 rounded-2xl flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <div>
              <p className="font-semibold">Investimento realizado com sucesso!</p>
              <p className="text-sm opacity-80">Redirecionando para o dashboard...</p>
            </div>
          </div>
        )}

        {!loading && !success && (
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Escolha da fonte de saldo */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Usar saldo de
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => { setFonte('disponivel'); setValor('') }}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all
                    ${fonte === 'disponivel'
                      ? 'border-blue-500 bg-blue-500/10'
                      : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
                    }`}
                >
                  <Wallet className={`w-5 h-5 ${fonte === 'disponivel' ? 'text-blue-400' : 'text-gray-500'}`} />
                  <div>
                    <p className="text-xs text-gray-400">Saldo Disponível</p>
                    <p className={`font-bold ${fonte === 'disponivel' ? 'text-white' : 'text-gray-300'}`}>
                      {fmt(saldoDisp)}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => { setFonte('rendimento'); setValor('') }}
                  disabled={saldoRend <= 0}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all
                    ${fonte === 'rendimento'
                      ? 'border-green-500 bg-green-500/10'
                      : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
                    }
                    ${saldoRend <= 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <TrendingUp className={`w-5 h-5 ${fonte === 'rendimento' ? 'text-green-400' : 'text-gray-500'}`} />
                  <div>
                    <p className="text-xs text-gray-400">Saldo de Rendimento</p>
                    <p className={`font-bold ${fonte === 'rendimento' ? 'text-white' : 'text-gray-300'}`}>
                      {fmt(saldoRend)}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Seleção do Robô */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Escolha o Robô
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {robots.map(robot => (
                  <button
                    key={robot.id}
                    type="button"
                    onClick={() => setSelectedId(robot.id)}
                    className={`flex items-start gap-3 p-4 rounded-xl border-2 text-left transition-all
                      ${selectedId === robot.id
                        ? 'border-primary-500 bg-primary-500/10'
                        : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
                      }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-gray-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-5 h-5 text-primary-400" />
                    </div>
                    <div>
                      <p className="font-semibold text-white">{robot.nome}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        <span className="text-green-400 font-medium">
                          {(robot.rendimento_diario * 100).toFixed(1)}%/dia
                        </span>
                        {' · '}{robot.prazo_dias}d mínimo
                      </p>
                    </div>
                    {selectedId === robot.id && (
                      <CheckCircle2 className="w-5 h-5 text-primary-400 ml-auto shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Valor */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Valor a investir
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium">R$</span>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  max={saldoAtivo}
                  value={valor}
                  onChange={e => setValor(e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 pl-10 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
                />
                <button
                  type="button"
                  onClick={() => setValor(String(saldoAtivo))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-primary-400 hover:text-primary-300 font-medium"
                >
                  Máx
                </button>
              </div>
              {valorNum > saldoAtivo && (
                <p className="text-red-400 text-xs mt-1">
                  Valor maior que o saldo {fonte === 'disponivel' ? 'disponível' : 'de rendimento'}
                </p>
              )}
            </div>

            {/* Simulação */}
            {selected && valorNum > 0 && (
              <div className="bg-gray-800 rounded-2xl p-5 border border-gray-700">
                <div className="flex items-center gap-2 text-gray-400 text-sm mb-4">
                  <Calculator className="w-4 h-4" />
                  Simulação do investimento
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-400">Valor investido</p>
                    <p className="text-white font-semibold text-base">{fmt(valorNum)}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Rend. por hora</p>
                    <p className="text-green-400 font-semibold text-base">
                      {fmt(rendHora)}
                      <span className="text-xs text-gray-500 ml-1">
                        ({(selected.rendimento_diario / 24 * 100).toFixed(4)}%/h)
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Rend. por dia</p>
                    <p className="text-green-400 font-semibold">{fmt(rendDia)}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Liberação p/ saque</p>
                    <p className="text-white font-semibold">{dataLib}</p>
                  </div>
                  <div className="col-span-2 border-t border-gray-700 pt-3">
                    <p className="text-gray-400">Rendimento após prazo mínimo ({selected.prazo_dias}d)</p>
                    <p className="text-green-400 font-bold text-lg">{fmt(rendDia * selected.prazo_dias)}</p>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-900/40 border border-red-700 text-red-300 px-4 py-3 rounded-xl text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedId || valorNum <= 0 || valorNum > saldoAtivo || submitting}
              className="w-full bg-primary-600 hover:bg-primary-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Processando...' : 'Confirmar Investimento'}
            </button>
          </form>
        )}
      </div>
    </Layout>
  )
}

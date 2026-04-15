import { useState } from 'react'
import { CheckCircle, Lock, Bot, Loader2 } from 'lucide-react'
import type { Investment } from '../../types'
import { resgatarInvestimento } from '../../lib/investments'

function fmt(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR')
}

function diasRestantes(iso: string): number {
  const diff = new Date(iso).getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

interface Props {
  investments: Investment[]
  onRefresh: () => void
}

export default function ActiveInvestments({ investments, onRefresh }: Props) {
  const [loading, setLoading] = useState<string | null>(null)
  const [error,   setError]   = useState<string | null>(null)

  async function handleResgate(id: string) {
    setLoading(id)
    setError(null)
    try {
      await resgatarInvestimento(id)
      onRefresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao resgatar')
    } finally {
      setLoading(null)
    }
  }

  if (investments.length === 0) {
    return (
      <div className="bg-gray-800/50 rounded-2xl p-10 text-center text-gray-500">
        <Bot className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p>Nenhum investimento ativo.<br />Acesse a aba <strong>Investir</strong> para começar.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="bg-red-900/40 border border-red-700 text-red-300 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}
      {investments.map(inv => {
        const liberado = new Date() >= new Date(inv.data_liberacao_saque)
        const dias     = diasRestantes(inv.data_liberacao_saque)
        const rendDia  = inv.valor_investido * inv.rendimento_diario_percentual

        return (
          <div key={inv.id} className="bg-gray-800 rounded-2xl p-5 border border-gray-700 flex flex-col sm:flex-row sm:items-center gap-4">
            {/* Robô */}
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary-500/20 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-primary-400" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-white">{inv.robot?.nome ?? 'Robô'}</p>
                <p className="text-xs text-gray-400">
                  Desde {fmtDate(inv.data_inicio)}
                </p>
              </div>
            </div>

            {/* Dados */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm flex-1">
              <div>
                <p className="text-gray-400 text-xs">Investido</p>
                <p className="font-semibold text-white">{fmt(inv.valor_investido)}</p>
              </div>
              <div>
                <p className="text-gray-400 text-xs">Rend./dia</p>
                <p className="font-semibold text-green-400">
                  {(inv.rendimento_diario_percentual * 100).toFixed(1)}% · {fmt(rendDia)}
                </p>
              </div>
              <div>
                <p className="text-gray-400 text-xs">Liberação</p>
                <p className="font-semibold">{fmtDate(inv.data_liberacao_saque)}</p>
              </div>
              <div>
                <p className="text-gray-400 text-xs">Status</p>
                {liberado ? (
                  <span className="inline-flex items-center gap-1 text-green-400 font-semibold">
                    <CheckCircle className="w-3.5 h-3.5" /> Liberado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-orange-400 font-semibold">
                    <Lock className="w-3.5 h-3.5" /> {dias}d restantes
                  </span>
                )}
              </div>
            </div>

            {/* Ação */}
            <div>
              <button
                disabled={!liberado || loading === inv.id}
                onClick={() => handleResgate(inv.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2
                  ${liberado
                    ? 'bg-primary-600 hover:bg-primary-500 text-white'
                    : 'bg-gray-700 text-gray-500 cursor-not-allowed'
                  }`}
              >
                {loading === inv.id && <Loader2 className="w-4 h-4 animate-spin" />}
                Resgatar
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

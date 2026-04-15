import { Wallet, TrendingUp, Lock, BarChart3 } from 'lucide-react'
import type { DashboardSummary } from '../../types'

function fmt(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

interface CardProps {
  icon: React.ElementType
  label: string
  value: number
  color: string
  bg: string
}

function Card({ icon: Icon, label, value, color, bg }: CardProps) {
  return (
    <div className={`rounded-2xl p-5 ${bg} border border-white/5 flex items-center gap-4`}>
      <div className={`p-3 rounded-xl ${color} bg-white/10`}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-xs text-gray-400 uppercase tracking-wider">{label}</p>
        <p className="text-2xl font-bold mt-0.5">{fmt(value)}</p>
      </div>
    </div>
  )
}

export default function BalanceCards({ summary }: { summary: DashboardSummary }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <Card
        icon={Wallet}
        label="Saldo Disponível"
        value={summary.saldo_disponivel}
        color="text-blue-400"
        bg="bg-blue-500/10"
      />
      <Card
        icon={Lock}
        label="Saldo Investido"
        value={summary.saldo_investido}
        color="text-orange-400"
        bg="bg-orange-500/10"
      />
      <Card
        icon={TrendingUp}
        label="Saldo de Rendimento"
        value={summary.saldo_rendimento}
        color="text-green-400"
        bg="bg-green-500/10"
      />
      <Card
        icon={BarChart3}
        label="Total Geral"
        value={summary.total_geral}
        color="text-purple-400"
        bg="bg-purple-500/10"
      />
    </div>
  )
}

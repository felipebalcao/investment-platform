import { Bot, Clock, TrendingUp } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Robot } from '../../types'

const COLORS = [
  'from-blue-600 to-blue-800',
  'from-purple-600 to-purple-800',
  'from-orange-500 to-orange-700',
  'from-red-500 to-red-700',
  'from-yellow-500 to-yellow-700',
]

interface Props {
  robot: Robot
  index: number
  showInvest?: boolean
}

export default function RobotCard({ robot, index, showInvest = true }: Props) {
  const navigate = useNavigate()
  const color    = COLORS[index % COLORS.length]

  return (
    <div className={`bg-gradient-to-br ${color} rounded-2xl p-5 text-white relative overflow-hidden`}>
      {/* bg icon */}
      <Bot className="absolute right-3 top-3 w-20 h-20 opacity-10" />

      <p className="text-xs uppercase tracking-widest opacity-70 mb-1">Robô {index + 1}</p>
      <h3 className="text-lg font-bold mb-4">{robot.nome}</h3>

      <div className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 opacity-80" />
          <span className="font-semibold text-base">{(robot.rendimento_diario * 100).toFixed(1)}%</span>
          <span className="opacity-70">ao dia</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 opacity-80" />
          <span>Prazo mínimo: <strong>{robot.prazo_dias} dias</strong></span>
        </div>
      </div>

      {showInvest && (
        <button
          onClick={() => navigate('/invest', { state: { robotId: robot.id } })}
          className="mt-5 w-full py-2 bg-white/20 hover:bg-white/30 rounded-xl text-sm font-semibold transition-all backdrop-blur-sm"
        >
          Investir neste robô
        </button>
      )}
    </div>
  )
}

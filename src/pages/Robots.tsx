import { useEffect, useState } from 'react'
import Layout from '../components/shared/Layout'
import Spinner from '../components/shared/Spinner'
import RobotCard from '../components/dashboard/RobotCard'
import { fetchRobots } from '../lib/investments'
import type { Robot } from '../types'

export default function Robots() {
  const [robots,  setRobots]  = useState<Robot[]>([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  useEffect(() => {
    fetchRobots()
      .then(setRobots)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <Layout>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Robôs de Investimento</h1>
          <p className="text-gray-400 text-sm mt-1">
            Escolha um robô e comece a ganhar rendimentos diários automaticamente.
          </p>
        </div>

        {/* Tabela comparativa */}
        <div className="bg-gray-900 rounded-2xl border border-gray-700 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-700">
            <h2 className="font-semibold text-white">Comparativo de Robôs</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-400 text-xs uppercase tracking-wider border-b border-gray-700">
                  <th className="px-6 py-3 text-left">Robô</th>
                  <th className="px-6 py-3 text-center">Rend. Diário</th>
                  <th className="px-6 py-3 text-center">Prazo mínimo</th>
                  <th className="px-6 py-3 text-center">Rend. em R$ 1.000</th>
                  <th className="px-6 py-3 text-center">Ação</th>
                </tr>
              </thead>
              <tbody>
                {robots.map(r => (
                  <tr key={r.id} className="border-b border-gray-800 hover:bg-gray-800/40 transition-colors">
                    <td className="px-6 py-4 font-medium text-white">{r.nome}</td>
                    <td className="px-6 py-4 text-center text-green-400 font-semibold">
                      {(r.rendimento_diario * 100).toFixed(1)}%
                    </td>
                    <td className="px-6 py-4 text-center text-gray-300">{r.prazo_dias} dias</td>
                    <td className="px-6 py-4 text-center text-gray-300">
                      R$ {(1000 * r.rendimento_diario).toFixed(2)}/dia
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => window.location.href = `/invest?robot=${r.id}`}
                        className="bg-primary-600 hover:bg-primary-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                      >
                        Investir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {loading && (
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        )}
        {error && (
          <div className="bg-red-900/40 border border-red-700 text-red-300 px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        {/* Cards */}
        {!loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {robots.map((robot, i) => (
              <RobotCard key={robot.id} robot={robot} index={i} />
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}

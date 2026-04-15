import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Bot, TrendingUp, ScrollText, LogOut, LineChart
} from 'lucide-react'
import { signOut } from '../../lib/auth'
import { useAuth } from '../../lib/AuthContext'

const navLinks = [
  { to: '/dashboard',  label: 'Dashboard',   icon: LayoutDashboard },
  { to: '/robots',     label: 'Robôs',        icon: Bot             },
  { to: '/invest',     label: 'Investir',     icon: TrendingUp      },
  { to: '/earnings',   label: 'Rendimentos',  icon: LineChart       },
  { to: '/history',    label: 'Extrato',      icon: ScrollText      },
]

export default function Navbar() {
  const navigate   = useNavigate()
  const location   = useLocation()
  const { user }   = useAuth()

  async function handleLogout() {
    await signOut()
    navigate('/login')
  }

  return (
    <nav className="bg-gray-900 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/dashboard" className="flex items-center gap-2 font-bold text-xl text-primary-400">
            <Bot className="w-6 h-6" />
            RoboInvest
          </Link>

          {/* Links */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                  ${location.pathname === to
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
          </div>

          {/* Usuário + Logout */}
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-400 hidden sm:block truncate max-w-[160px]">
              {user?.email}
            </span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 text-sm text-gray-400 hover:text-red-400 transition-colors p-2 rounded-lg hover:bg-gray-800"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="md:hidden border-t border-gray-700 px-2 pb-2 flex gap-1">
        {navLinks.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-lg text-xs font-medium flex-1 transition-colors
              ${location.pathname === to
                ? 'bg-primary-600 text-white'
                : 'text-gray-300 hover:bg-gray-800'
              }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  )
}

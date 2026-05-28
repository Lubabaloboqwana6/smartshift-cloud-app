import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const linkClass =
  'block rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
const activeClass =
  'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-100'

export default function Sidebar() {
  const { user } = useAuth()

  const items = []
  if (user?.role === 'shift') {
    items.push({ to: '/shift', label: 'Shift home' })
  }
  if (user?.role === 'chief') {
    items.push({ to: '/chief', label: 'Chief overview' })
  }
  if (user?.role === 'hr') {
    items.push({ to: '/hr', label: 'HR overview' })
  }

  return (
    <aside className="w-52 shrink-0 border-r border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-900/50">
      <nav className="flex flex-col gap-0.5 p-3">
        <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Navigate
        </p>
        {items.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              `${linkClass} ${isActive ? activeClass : ''}`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

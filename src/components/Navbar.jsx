import { useAuth } from '../context/AuthContext'

function roleLabel(user) {
  if (!user) return ''
  if (user.role === 'shift') return `Shift ${user.shift}`
  if (user.role === 'chief') return 'Chief'
  if (user.role === 'hr') return 'HR'
  return user.role
}

export default function Navbar() {
  const { user, logout } = useAuth()

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-700 dark:bg-slate-900/90">
      <div className="flex h-14 items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            SmartShifts
          </span>
          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
            {roleLabel(user)}
          </span>
        </div>
        <button
          type="button"
          onClick={logout}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Log out
        </button>
      </div>
    </header>
  )
}

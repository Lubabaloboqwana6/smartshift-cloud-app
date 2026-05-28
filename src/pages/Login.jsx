import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { pathForUser } from '../utils/pathForUser'

const OPTIONS = [
  { value: 'shift:A', label: 'Shift A' },
  { value: 'shift:B', label: 'Shift B' },
  { value: 'shift:C', label: 'Shift C' },
  { value: 'shift:D', label: 'Shift D' },
  { value: 'chief', label: 'Chief' },
  { value: 'hr', label: 'HR' },
]

function parseSelection(value) {
  if (value.startsWith('shift:')) {
    return { role: 'shift', shift: value.slice(6) }
  }
  if (value === 'chief') return { role: 'chief', shift: null }
  if (value === 'hr') return { role: 'hr', shift: null }
  return null
}

export default function Login() {
  const { user, login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [selection, setSelection] = useState('shift:A')

  const from = location.state?.from?.pathname

  if (isAuthenticated) {
    return <Navigate to={from && from !== '/login' ? from : pathForUser(user)} replace />
  }

  function handleSubmit(e) {
    e.preventDefault()
    const parsed = parseSelection(selection)
    if (!parsed) return
    login(parsed.role, parsed.shift)
    navigate(pathForUser({ role: parsed.role, shift: parsed.shift }), { replace: true })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h1 className="text-center text-2xl font-semibold text-slate-900 dark:text-white">
          SmartShifts
        </h1>
        <p className="mt-1 text-center text-sm text-slate-500 dark:text-slate-400">
          Sign in as a shift or role (mock, local only)
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label
              htmlFor="persona"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Who is signing in?
            </label>
            <select
              id="persona"
              value={selection}
              onChange={(e) => setSelection(e.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              {OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          >
            Continue
          </button>
        </form>
      </div>
    </div>
  )
}

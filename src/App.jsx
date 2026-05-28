import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { pathForUser } from './utils/pathForUser'
import ChiefDashboard from './pages/ChiefDashboard'
import HRDashboard from './pages/HRDashboard'
import Login from './pages/Login'
import ShiftDashboard from './pages/ShiftDashboard'

function RequireRole({ allowedRoles, children }) {
  const { user, isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={pathForUser(user)} replace />
  }

  if (user.role === 'shift' && !user.shift) {
    return <Navigate to="/login" replace />
  }

  return children
}

function HomeRedirect() {
  const { user, isAuthenticated } = useAuth()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <Navigate to={pathForUser(user)} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/shift"
        element={
          <RequireRole allowedRoles={['shift']}>
            <ShiftDashboard />
          </RequireRole>
        }
      />
      <Route
        path="/chief"
        element={
          <RequireRole allowedRoles={['chief']}>
            <ChiefDashboard />
          </RequireRole>
        }
      />
      <Route
        path="/hr"
        element={
          <RequireRole allowedRoles={['hr']}>
            <HRDashboard />
          </RequireRole>
        }
      />
      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  )
}

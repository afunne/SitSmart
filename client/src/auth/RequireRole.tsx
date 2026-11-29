import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import type { Role } from '../api/types.ts'
import ForbiddenPage from '../pages/ForbiddenPage.tsx'
import { useAuth } from './AuthContext.tsx'

interface RequireRoleProps {
  roles: Role[]
  children: ReactNode
}

/**
 * Renders children only for a logged-in user with one of the given roles. Logged out: goes to
 * /login. Logged in with another role: shows "Ligipääs keelatud" (sending them to /login would
 * only bring them back here after logging in, in a loop).
 */
export default function RequireRole({ roles, children }: RequireRoleProps) {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) {
    // `from` lets the login page send the user back after logging in.
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (!roles.includes(user.role)) {
    return <ForbiddenPage />
  }

  return children
}

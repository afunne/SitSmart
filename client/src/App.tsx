import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { AuthProvider, useAuth } from './auth/AuthContext.tsx'
import RequireRole from './auth/RequireRole.tsx'
import AdminLayout from './components/AdminLayout.tsx'
import Layout from './components/Layout.tsx'
import AdminEvents from './pages/admin/AdminEvents.tsx'
import AdminHalls from './pages/admin/AdminHalls.tsx'
import Controller from './pages/Controller.tsx'
import Design from './pages/Design.tsx'
import EventDetail from './pages/EventDetail.tsx'
import Events from './pages/Events.tsx'
import Login from './pages/Login.tsx'
import MyTickets from './pages/MyTickets.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'
import Register from './pages/Register.tsx'

// Loaded only when an admin opens it: it is the only page using recharts, a large part of the bundle.
const AdminStats = lazy(() => import('./pages/admin/AdminStats.tsx'))

/**
 * Frame of /admin/*: the sidebar for admins, the normal site layout for everyone else. Each admin
 * page keeps its own RequireRole, so a visitor is sent to the login page and another role sees
 * "Ligipääs keelatud", both with the usual header.
 */
function AdminArea() {
  const { user } = useAuth()
  return user?.role === 'Admin' ? <AdminLayout /> : <Layout />
}

const router = createBrowserRouter([
  {
    path: 'admin',
    element: <AdminArea />,
    children: [
      // /admin itself has no page: go to the first admin page (which checks the role).
      { index: true, element: <Navigate to="/admin/events" replace /> },
      {
        path: 'halls',
        element: (
          <RequireRole roles={['Admin']}>
            <AdminHalls />
          </RequireRole>
        ),
      },
      {
        path: 'events',
        element: (
          <RequireRole roles={['Admin']}>
            <AdminEvents />
          </RequireRole>
        ),
      },
      {
        path: 'stats',
        element: (
          <RequireRole roles={['Admin']}>
            <Suspense>
              <AdminStats />
            </Suspense>
          </RequireRole>
        ),
      },
    ],
  },
  {
    element: <Layout />,
    children: [
      { index: true, element: <Events /> },
      { path: 'events/:id', element: <EventDetail /> },
      {
        path: 'my-tickets',
        element: (
          <RequireRole roles={['Buyer']}>
            <MyTickets />
          </RequireRole>
        ),
      },
      {
        path: 'controller',
        element: (
          <RequireRole roles={['Controller']}>
            <Controller />
          </RequireRole>
        ),
      },
      { path: 'login', element: <Login /> },
      // Open to everyone; a logged-in user is sent to "/" by the page itself.
      { path: 'register', element: <Register /> },
      // The design system, open to everyone (linked from the footer).
      { path: 'disain', element: <Design /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}

import { Container } from '@radix-ui/themes'
import { NavLink, Outlet, Link as RouterLink, useNavigate } from 'react-router'
import type { Role } from '../api/types.ts'
import { useAuth } from '../auth/AuthContext.tsx'
import './Layout.css'

interface NavItem {
  to: string
  label: string
  /** Roles that see the link; undefined = everyone, also logged-out visitors. */
  roles?: Role[]
}

const navItems: NavItem[] = [
  { to: '/', label: 'Üritused' },
  { to: '/my-tickets', label: 'Minu piletid', roles: ['Buyer'] },
  { to: '/controller', label: 'Kontroll', roles: ['Controller'] },
  { to: '/admin/halls', label: 'Saalid', roles: ['Admin'] },
  { to: '/admin/events', label: 'Halda üritusi', roles: ['Admin'] },
  { to: '/admin/stats', label: 'Statistika', roles: ['Admin'] },
]

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const visibleItems = navItems.filter(item => !item.roles || (user && item.roles.includes(user.role)))

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <>
      <header className="site-header">
        <Container size="4" px="4">
          <div className="site-header-bar">
            <RouterLink to="/" className="logo-plate">
              <span className="logo-crop">
                <img src="/img/Sitsmart_logo.png" alt="SitSmart" />
              </span>
            </RouterLink>

            <div className="site-header-right">
              <nav aria-label="Peamenüü">
                <ul className="nav-list">
                  {visibleItems.map(item => (
                    <li key={item.to}>
                      {/* NavLink marks the current page with aria-current="page"; the CSS styles
                          the active pill from that, so what is seen and what is announced match. */}
                      <NavLink to={item.to} end={item.to === '/'} className="nav-link">
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>

              {user ? (
                <div className="header-account">
                  <span className="header-email">{user.email}</span>
                  <button type="button" className="header-button header-button--outline" onClick={handleLogout}>
                    Logi välja
                  </button>
                </div>
              ) : (
                <RouterLink to="/login" className="header-button header-button--primary">
                  Logi sisse
                </RouterLink>
              )}
            </div>
          </div>
        </Container>
      </header>

      <main>
        <Outlet />
      </main>
    </>
  )
}

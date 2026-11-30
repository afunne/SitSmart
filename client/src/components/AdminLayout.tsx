import { NavLink, Outlet, Link as RouterLink, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext.tsx'
import SkipLink, { MAIN_ID } from './SkipLink.tsx'
import './AdminLayout.css'

const adminItems = [
  { to: '/admin/events', label: 'Üritused' },
  { to: '/admin/halls', label: 'Saalid' },
  { to: '/admin/stats', label: 'Statistika' },
]

/**
 * The admin area's frame: a sidebar (logo, admin menu, account) instead of the site header.
 * Only for admins; App.tsx gives everyone else the normal Layout on /admin/*, where each page's
 * RequireRole sends them to the login page or shows "Ligipääs keelatud".
 */
export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  /* Leave the admin area before logging out: an admin page still on screen would make its RequireRole
     send us to /login instead. flushSync puts the home page on screen at once; a normal navigation
     is a transition, which would still be pending when logout() runs. */
  const handleLogout = () => {
    void navigate('/', { flushSync: true })
    logout()
  }

  return (
    <div className="admin-layout">
      <SkipLink />
      <aside className="admin-sidebar">
        <div className="admin-brand">
          {/* Back to the public site. */}
          <RouterLink to="/" className="logo-plate">
            <span className="logo-crop">
              <img src="/img/Sitsmart_logo.png" alt="SitSmart" />
            </span>
          </RouterLink>
          <span className="admin-brand-label">Admin</span>
        </div>

        <nav aria-label="Admini menüü" className="admin-nav-wrap">
          <ul className="admin-nav">
            {adminItems.map(item => (
              <li key={item.to}>
                {/* NavLink sets aria-current="page" on the current page; the CSS styles that. */}
                <NavLink to={item.to} className="admin-nav-link">{item.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="admin-account">
          <span className="admin-account-email">{user?.email}</span>
          <button type="button" className="admin-logout" onClick={handleLogout}>Logi välja</button>
        </div>
      </aside>

      {/* tabIndex -1: the skip link moves focus here. */}
      <main id={MAIN_ID} tabIndex={-1} className="admin-main">
        <Outlet />
      </main>
    </div>
  )
}

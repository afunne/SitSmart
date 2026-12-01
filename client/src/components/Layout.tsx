import { useRef, useState, type KeyboardEvent } from 'react'
import { Container } from '@radix-ui/themes'
import { NavLink, Outlet, Link as RouterLink, useLocation, useNavigate } from 'react-router'
import type { Role } from '../api/types.ts'
import { useAuth } from '../auth/AuthContext.tsx'
import SkipLink, { MAIN_ID } from './SkipLink.tsx'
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

const MOBILE_MENU_ID = 'mobile-menu'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const visibleItems = navItems.filter(item => !item.roles || (user && item.roles.includes(user.role)))

  // The phone menu remembers the page it was opened on, so it closes by itself on every
  // navigation (a link in it, the logo, the back button) without an effect.
  const [menuOpenAt, setMenuOpenAt] = useState<string | null>(null)
  const menuOpen = menuOpenAt === location.key
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  const handleLogout = () => {
    setMenuOpenAt(null)
    logout()
    navigate('/')
  }

  // Escape closes the menu and puts focus back on the button that opened it.
  const handleHeaderKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && menuOpen) {
      setMenuOpenAt(null)
      menuButtonRef.current?.focus()
    }
  }

  const links = (className: string) => visibleItems.map(item => (
    <li key={item.to}>
      {/* NavLink marks the current page with aria-current="page"; the CSS styles
          the active pill from that, so what is seen and what is announced match. */}
      <NavLink to={item.to} end={item.to === '/'} className={className}>
        {item.label}
      </NavLink>
    </li>
  ))

  return (
    // A column at least as tall as the screen, so the footer sits at the bottom of a short page.
    <div className="site-shell">
      <SkipLink />
      <header className="site-header" onKeyDown={handleHeaderKeyDown}>
        <Container size="4" px="4">
          <div className="site-header-bar">
            <RouterLink to="/" className="logo-plate">
              <span className="logo-crop">
                <img src="/img/Sitsmart_logo.png" alt="SitSmart" />
              </span>
            </RouterLink>

            {/* Desktop: menu and account in the bar. Hidden under 768px, where the ☰ button takes over. */}
            <div className="site-header-right">
              <nav aria-label="Peamenüü">
                <ul className="nav-list">{links('nav-link')}</ul>
              </nav>

              {user ? (
                <div className="header-account">
                  <span className="header-email">{user.email}</span>
                  <button type="button" className="header-button header-button--outline" onClick={handleLogout}>
                    Logi välja
                  </button>
                </div>
              ) : (
                <div className="header-account">
                  <RouterLink to="/register" className="header-button header-button--outline">
                    Registreeru
                  </RouterLink>
                  <RouterLink to="/login" className="header-button header-button--primary">
                    Logi sisse
                  </RouterLink>
                </div>
              )}
            </div>

            <button
              ref={menuButtonRef}
              type="button"
              className="menu-button"
              aria-label={menuOpen ? 'Sulge menüü' : 'Ava menüü'}
              aria-expanded={menuOpen}
              aria-controls={MOBILE_MENU_ID}
              onClick={() => setMenuOpenAt(menuOpen ? null : location.key)}
            >
              <i className={menuOpen ? 'ti ti-x' : 'ti ti-menu-2'} aria-hidden="true" />
            </button>
          </div>
        </Container>

        {/* Phones: the same links, the e-mail and the account button, stacked under the bar.
            CSS hides it from 768px up even if it was left open. */}
        {menuOpen && (
          <div id={MOBILE_MENU_ID} className="mobile-menu">
            <Container size="4" px="4">
              <nav aria-label="Peamenüü">
                <ul className="mobile-nav-list">{links('mobile-nav-link')}</ul>
              </nav>

              {user ? (
                <div className="mobile-account">
                  <span className="header-email mobile-email">{user.email}</span>
                  <button type="button" className="header-button header-button--outline" onClick={handleLogout}>
                    Logi välja
                  </button>
                </div>
              ) : (
                <div className="mobile-account">
                  <RouterLink to="/login" className="header-button header-button--primary">
                    Logi sisse
                  </RouterLink>
                  <RouterLink to="/register" className="header-button header-button--outline">
                    Registreeru
                  </RouterLink>
                </div>
              )}
            </Container>
          </div>
        )}
      </header>

      {/* tabIndex -1: the skip link moves focus here. */}
      <main id={MAIN_ID} tabIndex={-1} className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <Container size="4" px="4">
          <div className="site-footer-bar">
            <span>SitSmart - piletimüük istekoha valikuga</span>
            <nav aria-label="Jalus">
              <ul className="footer-links">
                <li>
                  <NavLink to="/disain" className="footer-link">Disain</NavLink>
                </li>
              </ul>
            </nav>
          </div>
        </Container>
      </footer>
    </div>
  )
}

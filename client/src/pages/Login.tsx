import { useState, type FormEvent } from 'react'
import { Button, Container, Heading, Link, Section, Text, TextField } from '@radix-ui/themes'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type { Role } from '../api/types.ts'
import { useAuth } from '../auth/AuthContext.tsx'
import DecorativeSeatMap from '../components/DecorativeSeatMap.tsx'
import ErrorCallout from '../components/ErrorCallout.tsx'
import './Login.css'

const homeByRole: Partial<Record<Role, string>> = {
  Admin: '/admin/events',
  Controller: '/controller',
}

const WRONG_CREDENTIALS = 'Vale e-post või parool'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Only wrong credentials mark the fields as invalid; a network error isn't the fields' fault.
  const invalid = error === WRONG_CREDENTIALS

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      const user = await login(email.trim(), password)
      // Back to the page that sent us here (RequireRole, seat map), otherwise the role's home.
      const from = (location.state as { from?: { pathname: string; search: string } } | null)?.from
      navigate(from ? from.pathname + from.search : (homeByRole[user.role] ?? '/'), { replace: true })
    } catch (err) {
      // Login sends no token, so a 401 here means wrong credentials, not an expired session.
      setError(err instanceof ApiError && err.status === 401 ? WRONG_CREDENTIALS : errorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <Container size="4" px="4">
      <Section size="2">
        <div className="login-card">
          {/* Decoration only: the logo is also in the header, and the form says what to do. */}
          <div className="login-art" aria-hidden="true">
            <span className="logo-crop">
              <img src="/img/Sitsmart_logo.png" alt="" />
            </span>
            <DecorativeSeatMap />
            <p className="login-art-tagline">Sinu koht ootab.</p>
          </div>

          <div className="login-form-side">
            <Heading as="h1" size="7">Logi sisse</Heading>
            <Text as="p" size="3" className="login-intro">
              Logi sisse, et kohti broneerida ja oma pileteid näha.
            </Text>

            {error && <ErrorCallout message={error} mb="0" />}

            <form onSubmit={handleSubmit} className="login-form">
              <div className="login-field">
                <Text as="label" htmlFor="login-email" size="2" weight="medium">E-post</Text>
                <TextField.Root
                  id="login-email"
                  type="email"
                  size="3"
                  autoComplete="username"
                  required
                  color={invalid ? 'red' : undefined}
                  aria-invalid={invalid}
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                />
              </div>

              <div className="login-field">
                <Text as="label" htmlFor="login-password" size="2" weight="medium">Parool</Text>
                <TextField.Root
                  id="login-password"
                  type="password"
                  size="3"
                  autoComplete="current-password"
                  required
                  color={invalid ? 'red' : undefined}
                  aria-invalid={invalid}
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                />
              </div>

              <Button type="submit" size="3" loading={submitting} className="login-submit">
                Logi sisse
              </Button>
            </form>

            <Text as="p" size="2" className="login-switch">
              Pole kontot?{' '}
              <Link asChild><RouterLink to="/register">Registreeru</RouterLink></Link>
            </Text>
          </div>
        </div>
      </Section>
    </Container>
  )
}

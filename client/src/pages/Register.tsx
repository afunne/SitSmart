import { useRef, useState, type FormEvent } from 'react'
import { Button, Container, Heading, Link, Section, Text, TextField } from '@radix-ui/themes'
import { Navigate, Link as RouterLink, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ApiError } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type { RegisterRequest, RegisterValidationProblem } from '../api/types.ts'
import { useAuth } from '../auth/AuthContext.tsx'
import DecorativeSeatMap from '../components/DecorativeSeatMap.tsx'
import ErrorCallout from '../components/ErrorCallout.tsx'
import './Login.css'

type Field = keyof RegisterRequest
type FieldErrors = Partial<Record<Field, string>>

// Same rules as AuthService.RegisterAsync; the server checks again.
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 128
const MAX_EMAIL_LENGTH = 256
const EMAIL_PATTERN = /^[^@\s\p{Cc}]+@[^@\s\p{Cc}]+\.[^@\s\p{Cc}]+$/u

const FIELD_ORDER: Field[] = ['email', 'password', 'confirmPassword']

function validate({ email, password, confirmPassword }: RegisterRequest): FieldErrors {
  const errors: FieldErrors = {}

  if (!email) errors.email = 'E-post on kohustuslik.'
  else if (email.length > MAX_EMAIL_LENGTH) errors.email = `E-post võib olla kuni ${MAX_EMAIL_LENGTH} märki.`
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Sisesta kehtiv e-posti aadress (nt nimi@näide.ee).'

  if (password.length < MIN_PASSWORD_LENGTH) errors.password = `Parool peab olema vähemalt ${MIN_PASSWORD_LENGTH} märki.`
  else if (password.length > MAX_PASSWORD_LENGTH) errors.password = `Parool võib olla kuni ${MAX_PASSWORD_LENGTH} märki.`
  else if (!/\p{L}/u.test(password) || !/\d/.test(password)) {
    errors.password = 'Parool peab sisaldama vähemalt üht tähte ja üht numbrit.'
  }

  if (confirmPassword !== password) errors.confirmPassword = 'Paroolid ei kattu.'

  return errors
}

/** The messages of a 400 that belong to a field of this form; anything else in "errors" is left out. */
function readServerErrors(body: unknown): FieldErrors {
  const errors = (body as RegisterValidationProblem | null | undefined)?.errors ?? {}
  return Object.fromEntries(FIELD_ORDER.filter((name) => typeof errors[name] === 'string').map((name) => [name, errors[name]]))
}

export default function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState<RegisterRequest>({ email: '', password: '', confirmPassword: '' })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  // Errors that aren't about one field (e.g. no connection).
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const inputRefs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})

  // Already logged in (also right after registering): nothing to do here.
  if (user && !submitting) return <Navigate to="/" replace />

  const setValue = (field: Field, value: string) => {
    setValues(prev => ({ ...prev, [field]: value }))
    // The message stays until the field is changed, then it's checked again on submit.
    setFieldErrors(prev => ({ ...prev, [field]: undefined }))
  }

  // Focus the first field with a message, so keyboard and screen reader users land on it.
  const showFieldErrors = (errors: FieldErrors) => {
    setFieldErrors(errors)
    const first = FIELD_ORDER.find(field => errors[field])
    if (first) inputRefs.current[first]?.focus()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    const request = { ...values, email: values.email.trim() }
    const errors = validate(request)
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors)
      return
    }

    setSubmitting(true)
    try {
      await register(request)
      toast.success('Konto loodud!')
      navigate('/', { replace: true })
    } catch (err) {
      setSubmitting(false)
      if (err instanceof ApiError && err.status === 409) {
        showFieldErrors({ email: err.message })
      } else if (err instanceof ApiError && err.status === 400) {
        const serverErrors = readServerErrors(err.body)
        if (Object.keys(serverErrors).length > 0) showFieldErrors(serverErrors)
        else setError(errorMessage(err))
      } else {
        setError(errorMessage(err))
      }
    }
  }

  const field = (name: Field, label: string, type: 'email' | 'password', autoComplete: string, hint?: string) => {
    const id = `register-${name}`
    const message = fieldErrors[name]
    const describedBy = [hint && `${id}-hint`, message && `${id}-error`].filter(Boolean).join(' ') || undefined
    return (
      <div className="login-field">
        <Text as="label" htmlFor={id} size="2" weight="medium">{label}</Text>
        <TextField.Root
          ref={el => { inputRefs.current[name] = el }}
          id={id}
          type={type}
          size="3"
          autoComplete={autoComplete}
          required
          color={message ? 'red' : undefined}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy}
          value={values[name]}
          onChange={event => setValue(name, event.target.value)}
        />
        {hint && <Text as="p" size="2" id={`${id}-hint`} className="login-hint">{hint}</Text>}
        {message && <Text as="p" size="2" color="red" id={`${id}-error`} className="login-field-error">{message}</Text>}
      </div>
    )
  }

  return (
    <Container size="4" px="4">
      <Section size="2">
        <div className="login-card">
          {/* Decoration only, as on the login page. */}
          <div className="login-art" aria-hidden="true">
            <span className="logo-crop">
              <img src="/img/Sitsmart_logo.png" alt="" />
            </span>
            <DecorativeSeatMap />
            <p className="login-art-tagline">Sinu koht ootab.</p>
          </div>

          <div className="login-form-side">
            <Heading as="h1" size="7">Loo konto</Heading>
            <Text as="p" size="3" className="login-intro">
              Konto loomisega saad kohti broneerida, pileteid osta ja neid hiljem siit leida.
            </Text>

            {error && <ErrorCallout message={error} mb="0" />}

            {/* noValidate: our own messages (in Estonian, under the field) instead of the browser's bubbles. */}
            <form onSubmit={handleSubmit} className="login-form" noValidate>
              {field('email', 'E-post', 'email', 'email')}
              {field('password', 'Parool', 'password', 'new-password', 'Vähemalt 8 märki, täht ja number')}
              {field('confirmPassword', 'Parool uuesti', 'password', 'new-password')}

              <Button type="submit" size="3" loading={submitting} className="login-submit">
                Loo konto
              </Button>
            </form>

            <Text as="p" size="2" className="login-switch">
              Konto olemas?{' '}
              {/* Keeps "where to go after login" (e.g. the seat map) for the login page. */}
              <Link asChild><RouterLink to="/login" state={location.state}>Logi sisse</RouterLink></Link>
            </Text>
          </div>
        </div>
      </Section>
    </Container>
  )
}

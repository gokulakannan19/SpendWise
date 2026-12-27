import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { submitAuth, type AuthPage } from '../services/auth'
import { useOnlineStatus } from '../useOnlineStatus'

const titles = {
  login: 'Log in',
  signup: 'Sign up',
  'forgot-password': 'Forgot password?',
  'reset-password': 'Reset password',
}

interface AuthFormProps {
  page: AuthPage
  recoveryReady?: boolean
}

export default function AuthForm({ page, recoveryReady }: AuthFormProps) {
  const online = useOnlineStatus()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const reset = page === 'reset-password'
  const forgot = page === 'forgot-password'
  const newPassword = reset || page === 'signup'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    setBusy(true)
    try {
      const result = await submitAuth(page, new FormData(form))
      if (result.error) {
        setError(result.error)
      } else if (result.message) {
        form.reset()
        setMessage(result.message)
      }
    } catch {
      setError('Unable to complete the request. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (reset && !recoveryReady) {
    return (
      <>
        <p role="alert">This password reset link is invalid or has expired.</p>
        <Link to="/forgot-password">Request a new link</Link>
      </>
    )
  }

  if (message) {
    return (
      <>
        <p role="status">{message}</p>
        {reset ? <Link to="/">Continue to dashboard</Link> : <Link to="/login">Back to login</Link>}
      </>
    )
  }

  return (
    <>
      <h1 className="text-2xl font-bold">{titles[page]}</h1>
      {page === 'signup' && (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          SpendWise is currently in beta. Some features may change.
        </p>
      )}
      {forgot && <p>Enter your email to receive a password reset link.</p>}
      <form className="space-y-4" onSubmit={handleSubmit}>
        {!reset && (
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required />
          </label>
        )}
        {!forgot && (
          <label>
            {reset ? 'New password' : 'Password'}
            <input
              type="password"
              name="password"
              required
              autoComplete={newPassword ? 'new-password' : 'current-password'}
              aria-describedby={newPassword ? 'password-hint' : undefined}
            />
          </label>
        )}
        {newPassword && (
          <>
            <p id="password-hint" className="text-sm text-slate-600 dark:text-slate-300">
              At least 8 characters, including a letter and a number.
            </p>
            <label>
              Confirm password
              <input type="password" name="confirmPassword" autoComplete="new-password" required />
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <button
          disabled={busy || !online}
          className="w-full cursor-pointer rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white hover:bg-violet-700 disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? 'Please wait...' : forgot ? 'Send reset link' : titles[page]}
        </button>
      </form>
      {page === 'signup' && (
        <p className="text-sm">
          Learn how SpendWise uses your data in the <Link to="/privacy">Privacy Policy</Link>.
        </p>
      )}
      {page === 'login' ? (
        <div className="flex flex-wrap justify-between gap-3">
          <Link to="/forgot-password">Forgot password?</Link>
          <Link to="/signup">Sign up</Link>
        </div>
      ) : (
        <Link to="/login">Back to login</Link>
      )}
    </>
  )
}

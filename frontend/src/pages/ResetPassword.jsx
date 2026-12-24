// Route: /resetPassword?token=<token>
// Endpoint: POST /api/auth/reset-password
// Body: { token, password, confirmPassword }
// Token is read from the URL query string — the backend middleware accepts it
// from the request body (see README_backend.md §5.8).
import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import api from '../api'
import './auth.css'

function PasswordField({ id, name, label, autoComplete }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="auth-field-wrap">
      <label htmlFor={id} className="auth-field-label">{label}</label>
      <span className="auth-pw-field">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          minLength={8}
          className="auth-input auth-input--pw"
        />
        <button
          type="button"
          className="auth-pw-toggle"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible(v => !v)}
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </span>
    </div>
  )
}

export default function ResetPassword() {
  const [params]          = useSearchParams()
  const token             = params.get('token') ?? ''
  const formId            = useId()
  const [error,  setError]   = useState('')
  const [busy,   setBusy]    = useState(false)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const password        = e.currentTarget.elements[`${formId}-password`].value
    const confirmPassword = e.currentTarget.elements[`${formId}-confirmPassword`].value

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (!token) {
      setError('Reset token is missing. Please use the link from your email.')
      return
    }

    setBusy(true)
    try {
      // POST /api/auth/reset-password  body: { token, password, confirmPassword }
      await api.resetPassword({ token, password, confirmPassword })
      setSuccess(true)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <main className="auth-page">
      {/* left dark panel — consistent with the rest of the auth flow */}
      <section className="auth-left" aria-label="CampusDesk introduction">
        <div className="auth-left-circle auth-left-circle--top"    aria-hidden="true" />
        <div className="auth-left-circle auth-left-circle--bottom" aria-hidden="true" />
        <div className="auth-left-logo">
          <img src="/logo.png" alt="" className="auth-left-logo-img" />
          <span className="auth-left-logo-text">CampusDesk</span>
        </div>
        <div className="auth-left-body">
          <h1 className="auth-left-headline">Every document,<br />one calm desk.</h1>
        </div>
        <p className="auth-left-footer">Students, staff and admins sign in here.</p>
      </section>

      {/* right panel */}
      <section className="auth-right" aria-labelledby="rp-heading">
        <div className="auth-card">
          <h2 id="rp-heading" className="auth-card-title">Reset your password</h2>
          <p className="auth-card-subtitle">Enter a new password for your account.</p>

          {!token && (
            <p className="auth-form-error" role="alert">
              Invalid or missing reset link. Please request a new one from the{' '}
              <Link to="/login" className="auth-forgot-link" style={{ display: 'inline' }}>login page</Link>.
            </p>
          )}

          {success ? (
            <div className="auth-modal-success" style={{ marginTop: '12px' }}>
              <p role="status">Your password has been reset successfully.</p>
              <Link to="/login" className="auth-btn-primary" style={{ display: 'block', textAlign: 'center', marginTop: '12px', textDecoration: 'none', lineHeight: '50px' }}>
                Go to log in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="auth-form-body" noValidate>
              <PasswordField
                id={`${formId}-password`}
                name="password"
                label="New password"
                autoComplete="new-password"
              />
              <PasswordField
                id={`${formId}-confirmPassword`}
                name="confirmPassword"
                label="Confirm new password"
                autoComplete="new-password"
              />

              {error && <p role="alert" className="auth-form-error">{error}</p>}

              <button type="submit" className="auth-btn-primary" disabled={busy || !token}>
                {busy ? 'Please wait…' : 'Set new password'}
              </button>

              <div className="auth-forgot-wrap">
                <Link to="/login" className="auth-forgot-link">Back to log in</Link>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}

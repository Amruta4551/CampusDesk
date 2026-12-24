// Route: /createPassword?token=<token>
// Endpoint: POST /api/auth/staff/create-password
// Body: { token, password, confirmPassword }
// Reached via the invitation email link sent when an admin creates a staff account.
// Token is read from the URL query string — the backend middleware accepts it
// from the request body (see README_backend.md §5.3).
import { useId, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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

export default function CreatePassword() {
  const [params]            = useSearchParams()
  const token               = params.get('token') ?? ''
  const formId              = useId()
  const go                  = useNavigate()
  const [error,  setError]  = useState('')
  const [busy,   setBusy]   = useState(false)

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
      setError('Setup token is missing. Please use the link from your invitation email.')
      return
    }

    setBusy(true)
    try {
      // POST /api/auth/staff/create-password  body: { token, password, confirmPassword }
      await api.createPassword({ token, password, confirmPassword })
      // On success, redirect to sign-in (README_backend.md §5.3 — §6.3)
      go('/login')
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <main className="auth-page">
      {/* left dark panel */}
      <section className="auth-left" aria-label="CampusDesk introduction">
        <div className="auth-left-circle auth-left-circle--top"    aria-hidden="true" />
        <div className="auth-left-circle auth-left-circle--bottom" aria-hidden="true" />
        <div className="auth-left-logo">
          <img src="/logo.png" alt="" className="auth-left-logo-img" />
          <span className="auth-left-logo-text">CampusDesk</span>
        </div>
        <div className="auth-left-body">
          <h1 className="auth-left-headline">Every document,<br />one calm desk.</h1>
          <p style={{ color: 'rgba(255,255,255,.75)', fontSize: '15px', marginTop: '12px', lineHeight: '1.6' }}>
            You have been invited to join CampusDesk as a staff member.
            Set your password below to activate your account.
          </p>
        </div>
        <p className="auth-left-footer">Staff invitation setup</p>
      </section>

      {/* right panel */}
      <section className="auth-right" aria-labelledby="cp-heading">
        <div className="auth-card">
          <h2 id="cp-heading" className="auth-card-title">Set your password</h2>
          <p className="auth-card-subtitle">
            Choose a password to activate your staff account.
          </p>

          {!token && (
            <p className="auth-form-error" role="alert" style={{ marginBottom: '12px' }}>
              Invalid or missing invitation link. Contact your administrator.
            </p>
          )}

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
              label="Confirm password"
              autoComplete="new-password"
            />

            {error && <p role="alert" className="auth-form-error">{error}</p>}

            <button type="submit" className="auth-btn-primary" disabled={busy || !token}>
              {busy ? 'Please wait…' : 'Set password and activate account'}
            </button>

            <div className="auth-forgot-wrap">
              <Link to="/login" className="auth-forgot-link">Back to log in</Link>
            </div>
          </form>
        </div>
      </section>
    </main>
  )
}

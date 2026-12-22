import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, X } from 'lucide-react'
import api from '../api'
import { home } from '../components/ui'
import './auth.css'

/* ─── tiny helpers ─────────────────────────────────────────────────── */

function PasswordInput({ id, name, label, autoComplete = 'current-password' }) {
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
          {visible
            ? <EyeOff size={18} aria-hidden="true" />
            : <Eye    size={18} aria-hidden="true" />}
        </button>
      </span>
    </div>
  )
}

function TextField({ id, name, label, type = 'text', autoComplete, required = true, error }) {
  return (
    <div className="auth-field-wrap">
      <label htmlFor={id} className="auth-field-label">{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        className={`auth-input${error ? ' auth-input--err' : ''}`}
      />
      {error && <span className="auth-field-error" role="alert">{error}</span>}
    </div>
  )
}

/* ─── Forgot-password modal ─────────────────────────────────────────── */

function ForgotModal({ onClose, triggerRef }) {
  const dialogRef   = useRef(null)
  const firstFocusRef = useRef(null)   // focuses email input on open
  const formId      = useId()
  const emailId     = `${formId}-email`

  const [emailErr, setEmailErr]   = useState('')
  const [busy,     setBusy]       = useState(false)
  const [apiErr,   setApiErr]     = useState('')
  // DEMO BEHAVIOUR: success message is always shown after submit regardless of
  // whether the email exists, so we never leak which addresses are registered.
  const [success,  setSuccess]    = useState(false)

  /* open the native dialog and focus the first interactive element */
  useEffect(() => {
    const dlg = dialogRef.current
    dlg.showModal()
    firstFocusRef.current?.focus()

    /* close on Escape (native dialog handles this, but we also need cleanup) */
    const onCancel = e => { e.preventDefault(); handleClose() }
    dlg.addEventListener('cancel', onCancel)
    return () => dlg.removeEventListener('cancel', onCancel)
  }, [])

  /* close on backdrop click */
  function onDialogClick(e) {
    const rect = dialogRef.current.getBoundingClientRect()
    const clickedBackdrop =
      e.clientX < rect.left   || e.clientX > rect.right  ||
      e.clientY < rect.top    || e.clientY > rect.bottom
    if (clickedBackdrop) handleClose()
  }

  function handleClose() {
    dialogRef.current.close()
    onClose()
    /* return focus to the "Forgot password?" link */
    setTimeout(() => triggerRef.current?.focus(), 0)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setEmailErr(''); setApiErr('')

    const email = e.currentTarget.elements[emailId].value.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailErr('Enter a valid email address.')
      return
    }

    setBusy(true)
    try {
      await api.requestPasswordReset({ email })
      setSuccess(true)
    } catch {
      setApiErr('Something went wrong. Please try again.')
    }
    setBusy(false)
  }

  return (
    <dialog
      ref={dialogRef}
      className="auth-modal"
      aria-labelledby={`${formId}-title`}
      onClick={onDialogClick}
    >
      {/* header row */}
      <div className="auth-modal-header">
        <h2 id={`${formId}-title`} className="auth-modal-title">Reset your password</h2>
        <button
          type="button"
          className="auth-modal-close"
          aria-label="Close"
          onClick={handleClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {!success ? (
        <form onSubmit={handleSubmit} noValidate className="auth-modal-form">
          <p className="auth-modal-hint">
            Enter your college email and we will send you a reset link.
          </p>

          <div className="auth-field-wrap">
            <label htmlFor={emailId} className="auth-field-label">Email</label>
            <input
              ref={firstFocusRef}
              id={emailId}
              name={emailId}
              type="email"
              autoComplete="email"
              required
              className={`auth-input${emailErr ? ' auth-input--err' : ''}`}
            />
            {emailErr && <span className="auth-field-error" role="alert">{emailErr}</span>}
          </div>

          {apiErr && <p className="auth-modal-api-err" role="alert">{apiErr}</p>}

          <button
            type="submit"
            className="auth-btn-primary"
            disabled={busy}
          >
            {busy ? 'Please wait…' : 'Send reset link'}
          </button>

          <button
            type="button"
            className="auth-back-link"
            onClick={handleClose}
          >
            Back to log in
          </button>
        </form>
      ) : (
        /* DEMO BEHAVIOUR: always shown after submit — no real email is sent yet */
        <div className="auth-modal-success">
          <p role="status">
            If an account exists for this email, a reset link has been sent.
          </p>
          <button
            ref={firstFocusRef}
            type="button"
            className="auth-back-link"
            onClick={handleClose}
          >
            Back to log in
          </button>
        </div>
      )}
    </dialog>
  )
}

/* ─── login form ────────────────────────────────────────────────────── */

function LoginForm({ onForgotOpen, forgotTriggerRef }) {
  const formId = useId()
  const [error, setError]  = useState('')
  const [busy,  setBusy]   = useState(false)
  const go = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget))
      go(home(await api.login(data)))
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form-body" noValidate>
      <TextField
        id={`${formId}-email`}
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
      />

      <PasswordInput
        id={`${formId}-password`}
        name="password"
        label="Password"
      />

      {/* Forgot password — Log in tab only */}
      <div className="auth-forgot-wrap">
        <button
          ref={forgotTriggerRef}
          type="button"
          className="auth-forgot-link"
          onClick={onForgotOpen}
        >
          Forgot password?
        </button>
      </div>

      {error && <p role="alert" className="auth-form-error">{error}</p>}

      <button type="submit" className="auth-btn-primary" disabled={busy}>
        {busy ? 'Please wait…' : 'Log in'}
      </button>
    </form>
  )
}

/* ─── signup form ───────────────────────────────────────────────────── */

const SIGNUP_TEXT_FIELDS = [
  ['name',   'Full name',  { autoComplete: 'name' }],
  ['prn',    'PRN',        { pattern: '[0-9]{8}[A-Z]', title: '8 digits and a capital letter, e.g. 72210345K' }],
  ['branch', 'Branch',     {}],
  ['year',   'Year',       {}],
  ['div',    'Division',   {}],
  ['phone',  'Phone',      { type: 'tel', pattern: '[+0-9 ]{10,16}', title: '10 to 16 digits', autoComplete: 'tel' }],
]

function SignupForm() {
  const formId = useId()
  const [error, setError]  = useState('')
  const [busy,  setBusy]   = useState(false)
  const go = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget))
      go(home(await api.signup(data)))
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form-body auth-form-body--signup" noValidate>
      {SIGNUP_TEXT_FIELDS.map(([name, label, props]) => (
        <TextField
          key={name}
          id={`${formId}-${name}`}
          name={name}
          label={label}
          {...props}
        />
      ))}

      {/* email + password at the bottom, same as the login tab */}
      <TextField
        id={`${formId}-email`}
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
      />

      <PasswordInput
        id={`${formId}-password`}
        name="password"
        label="Password"
        autoComplete="new-password"
      />

      {error && <p role="alert" className="auth-form-error">{error}</p>}

      <button type="submit" className="auth-btn-primary" disabled={busy}>
        {busy ? 'Please wait…' : 'Create account'}
      </button>
    </form>
  )
}

/* ─── page ──────────────────────────────────────────────────────────── */

export default function Auth() {
  const signup          = useSearchParams()[0].has('signup')
  const [forgotOpen, setForgotOpen] = useState(false)
  const forgotTriggerRef = useRef(null)

  return (
    <main className="auth-page">

      {/* ── left dark panel (matches image) ─────────────────────── */}
      <section className="auth-left" aria-label="CampusDesk introduction">
        {/* decorative circles */}
        <div className="auth-left-circle auth-left-circle--top"    aria-hidden="true" />
        <div className="auth-left-circle auth-left-circle--bottom" aria-hidden="true" />

        {/* logo */}
        <div className="auth-left-logo">
          <img src="/logo.png" alt="" className="auth-left-logo-img" />
          <span className="auth-left-logo-text">CampusDesk</span>
        </div>

        {/* headline + bullets */}
        <div className="auth-left-body">
          <h1 className="auth-left-headline">
            Every document,<br />one calm desk.
          </h1>
          <ul className="auth-left-bullets" aria-label="Key features">
            <li>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="auth-left-check">
                <circle cx="10" cy="10" r="9" stroke="#4ade80" strokeWidth="1.5"/>
                <path d="M6.5 10.5l2.5 2.5 5-5" stroke="#4ade80" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Track every request live
            </li>
            <li>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="auth-left-check">
                <circle cx="10" cy="10" r="9" stroke="#4ade80" strokeWidth="1.5"/>
                <path d="M6.5 10.5l2.5 2.5 5-5" stroke="#4ade80" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Collect with a one-time code
            </li>
            <li>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="auth-left-check">
                <circle cx="10" cy="10" r="9" stroke="#4ade80" strokeWidth="1.5"/>
                <path d="M6.5 10.5l2.5 2.5 5-5" stroke="#4ade80" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Download PDFs with a verifiable QR
            </li>
          </ul>
        </div>

        <p className="auth-left-footer">Students, staff and admins sign in here.</p>
      </section>

      {/* ── right white panel ────────────────────────────────────── */}
      <section className="auth-right" aria-labelledby="auth-heading">
        <div className="auth-card">
          <h2 id="auth-heading" className="auth-card-title">Welcome to CampusDesk</h2>
          <p className="auth-card-subtitle">
            Log in with your college account, or create a student account.
          </p>

          {/* tabs */}
          <nav className="auth-tabs" aria-label="Account options">
            <Link
              to="/login"
              aria-current={!signup ? 'page' : undefined}
            >
              Log in
            </Link>
            <Link
              to="/login?signup"
              aria-current={signup ? 'page' : undefined}
            >
              Create account
            </Link>
          </nav>

          {/* forms — key forces remount when tab switches */}
          {signup
            ? <SignupForm key="signup" />
            : <LoginForm
                key="login"
                onForgotOpen={() => setForgotOpen(true)}
                forgotTriggerRef={forgotTriggerRef}
              />
          }
        </div>
      </section>

      {/* ── forgot-password modal ─────────────────────────────────── */}
      {forgotOpen && (
        <ForgotModal
          onClose={() => setForgotOpen(false)}
          triggerRef={forgotTriggerRef}
        />
      )}
    </main>
  )
}

import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, X } from 'lucide-react'
import api, { home } from '../api'
import './auth.css'

/* ─── reusable field components ────────────────────────────────────── */

function PasswordInput({ id, name, label, autoComplete = 'current-password', minLength = 8 }) {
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
          minLength={minLength}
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

function TextField({ id, name, label, type = 'text', autoComplete, required = true, error, ...rest }) {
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
        {...rest}
      />
      {error && <span className="auth-field-error" role="alert">{error}</span>}
    </div>
  )
}

function SelectField({
  id,
  name,
  label,
  options = [],
  required = true,
  placeholder = 'Select…',
  loading = false,
  error,
  ...rest
}) {
  const errorId = error ? `${id}-error` : undefined
  return (
    <div className="auth-field-wrap">
      <label htmlFor={id} className="auth-field-label">{label}</label>
      <select
        id={id}
        name={name}
        required={required}
        className={`auth-input${error ? ' auth-input--err' : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
        defaultValue=""
        {...rest}
      >
        <option value="" disabled>
          {loading ? `Loading ${label.toLowerCase()}…` : placeholder}
        </option>
        {options.map(o => (
          <option key={o.value ?? o} value={o.value ?? o}>
            {o.label ?? o}
          </option>
        ))}
      </select>
      {error && <span id={errorId} className="auth-field-error" role="alert">{error}</span>}
    </div>
  )
}

/* ─── Forgot-password modal ─────────────────────────────────────────── */

function ForgotModal({ onClose, triggerRef }) {
  const dialogRef     = useRef(null)
  const firstFocusRef = useRef(null)
  const formId        = useId()
  const emailId       = `${formId}-email`

  const [emailErr, setEmailErr] = useState('')
  const [busy,     setBusy]     = useState(false)
  const [apiErr,   setApiErr]   = useState('')
  const [success,  setSuccess]  = useState(false)

  useEffect(() => {
    const dlg = dialogRef.current
    dlg.showModal()
    firstFocusRef.current?.focus()
    const onCancel = e => { e.preventDefault(); handleClose() }
    dlg.addEventListener('cancel', onCancel)
    return () => dlg.removeEventListener('cancel', onCancel)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onDialogClick(e) {
    const rect = dialogRef.current.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right ||
        e.clientY < rect.top  || e.clientY > rect.bottom) handleClose()
  }

  function handleClose() {
    dialogRef.current.close()
    onClose()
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
      // Real endpoint: POST /api/auth/request-reset-password-link
      await api.requestPasswordReset({ email })
      setSuccess(true)
    } catch {
      // Always show success to avoid leaking whether the email exists
      setSuccess(true)
    }
    setBusy(false)
  }

  return (
    <dialog ref={dialogRef} className="auth-modal" aria-labelledby={`${formId}-title`} onClick={onDialogClick}>
      <div className="auth-modal-header">
        <h2 id={`${formId}-title`} className="auth-modal-title">Reset your password</h2>
        <button type="button" className="auth-modal-close" aria-label="Close" onClick={handleClose}>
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
          <button type="submit" className="auth-btn-primary" disabled={busy}>
            {busy ? 'Please wait…' : 'Send reset link'}
          </button>
          <button type="button" className="auth-back-link" onClick={handleClose}>
            Back to log in
          </button>
        </form>
      ) : (
        <div className="auth-modal-success">
          <p role="status">
            If an account exists for this email, a reset link has been sent.
          </p>
          <button ref={firstFocusRef} type="button" className="auth-back-link" onClick={handleClose}>
            Back to log in
          </button>
        </div>
      )}
    </dialog>
  )
}

/* ─── login form ────────────────────────────────────────────────────── */

function LoginForm({ onForgotOpen, forgotTriggerRef }) {
  const formId          = useId()
  const [error, setError] = useState('')
  const [busy,  setBusy]  = useState(false)
  const go = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget))
      // Real endpoint: POST /api/auth/signin
      const user = await api.login(data)
      go(home(user))
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form-body" noValidate>
      <TextField id={`${formId}-email`}    name="email"    label="Email"    type="email" autoComplete="email" />
      <PasswordInput id={`${formId}-password`} name="password" label="Password" />

      <div className="auth-forgot-wrap">
        <button ref={forgotTriggerRef} type="button" className="auth-forgot-link" onClick={onForgotOpen}>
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
// Fields match POST /api/auth/signup/student exactly:
//   email, password, name, phone, departmentId,
//   prn, currentYear (number), admissionYear (number), passoutYear (number)
// 'role' is NOT sent — backend assigns "student".
// Account is created inactive; admin must activate before the student can sign in.

function SignupForm() {
  const formId             = useId()
  const [error,  setError] = useState('')
  const [busy,   setBusy]  = useState(false)
  const [depts,  setDepts] = useState([])
  const [departmentsLoading, setDepartmentsLoading] = useState(true)
  const [departmentLoadError, setDepartmentLoadError] = useState('')
  const [departmentLoadAttempt, setDepartmentLoadAttempt] = useState(0)
  const go = useNavigate()

  // Fetch departments as soon as the signup tab mounts
  useEffect(() => {
    let active = true
    setDepartmentsLoading(true)
    setDepartmentLoadError('')
    setDepts([])

    api.getDepartments()
      .then(({ departments }) => {
        if (!active) return
        if (!departments.length) {
          throw new Error('No departments are configured. Please contact the college office.')
        }
        setDepts(departments)
      })
      .catch(err => {
        if (!active) return
        setDepts([])
        setDepartmentLoadError(err.message || 'Could not load departments.')
      })
      .finally(() => {
        if (active) setDepartmentsLoading(false)
      })

    return () => { active = false }
  }, [departmentLoadAttempt])

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget))
      // Real endpoint: POST /api/auth/signup/student
      await api.signup(data)
      // Account is inactive — do NOT redirect to dashboard; show awaiting-activation message
      setError('') // clear any previous error
      setBusy(false)
      // Replace the form with a success notice by throwing a special value
      throw Object.assign(new Error('__success__'))
    } catch (err) {
      setBusy(false)
      if (err.message === '__success__') {
        setError('__success__')
        return
      }
      setError(err.message)
    }
  }

  if (error === '__success__') {
    return (
      <div className="auth-form-body">
        <div className="auth-modal-success" style={{ marginTop: 0 }}>
          <p role="status">
            Account created! Your account is currently inactive.
            An admin will activate it before you can sign in.
          </p>
          <Link to="/login" className="auth-back-link" style={{ display: 'block', textAlign: 'center', marginTop: '12px' }}>
            Back to log in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form-body auth-form-body--signup" noValidate>
      <TextField id={`${formId}-name`}  name="name"  label="Full name" autoComplete="name" />
      <TextField id={`${formId}-prn`}   name="prn"   label="PRN"
        pattern="[0-9]{8}[A-Z]" title="8 digits followed by one capital letter, e.g. 72210345K" />
      <TextField id={`${formId}-phone`} name="phone" label="Phone"
        type="tel" autoComplete="tel" pattern="[0-9]{10}" title="Enter exactly 10 digits" />

      {/* departmentId — populated from GET /api/department/ */}
      <SelectField
        id={`${formId}-departmentId`}
        name="departmentId"
        label="Department"
        options={depts.map(d => ({ value: d._id ?? d.id ?? d, label: d.name ?? d }))}
        placeholder={departmentLoadError ? 'Departments unavailable' : 'Select department…'}
        loading={departmentsLoading}
        error={departmentLoadError}
        disabled={departmentsLoading || Boolean(departmentLoadError) || !depts.length}
      />
      {departmentLoadError && (
        <button
          type="button"
          className="auth-back-link"
          onClick={() => setDepartmentLoadAttempt(attempt => attempt + 1)}
          disabled={departmentsLoading}
        >
          Retry loading departments
        </button>
      )}

      {/* Academic year fields — sent as numbers to the backend */}
      <TextField id={`${formId}-currentYear`}   name="currentYear"   label="Current year (e.g. 3)"
        type="number" min="1" max="5" inputMode="numeric" />
      <TextField id={`${formId}-admissionYear`} name="admissionYear" label="Admission year (e.g. 2022)"
        type="number" min="2000" max="2100" inputMode="numeric" />
      <TextField id={`${formId}-passoutYear`}   name="passoutYear"   label="Passout year (e.g. 2026)"
        type="number" min="2000" max="2100" inputMode="numeric" />

      <TextField id={`${formId}-email`}    name="email"    label="Email"    type="email" autoComplete="email" />
      <PasswordInput id={`${formId}-password`} name="password" label="Password" autoComplete="new-password" />

      {error && error !== '__success__' && <p role="alert" className="auth-form-error">{error}</p>}

      <button
        type="submit"
        className="auth-btn-primary"
        disabled={busy || departmentsLoading || Boolean(departmentLoadError) || !depts.length}
      >
        {busy ? 'Please wait…' : 'Create account'}
      </button>
    </form>
  )
}

/* ─── page ──────────────────────────────────────────────────────────── */

export default function Auth() {
  const signup           = useSearchParams()[0].has('signup')
  const [forgotOpen, setForgotOpen] = useState(false)
  const forgotTriggerRef = useRef(null)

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
          <ul className="auth-left-bullets" aria-label="Key features">
            {['Track every request live', 'Collect with a one-time code', 'Download PDFs with a verifiable QR'].map(text => (
              <li key={text}>
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="auth-left-check">
                  <circle cx="10" cy="10" r="9" stroke="#4ade80" strokeWidth="1.5"/>
                  <path d="M6.5 10.5l2.5 2.5 5-5" stroke="#4ade80" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="auth-left-footer">Students, staff and admins sign in here.</p>
      </section>

      {/* right panel */}
      <section className="auth-right" aria-labelledby="auth-heading">
        <div className="auth-card">
          <h2 id="auth-heading" className="auth-card-title">Welcome to CampusDesk</h2>
          <p className="auth-card-subtitle">
            Log in with your college account, or create a student account.
          </p>
          <nav className="auth-tabs" aria-label="Account options">
            <Link to="/login"        aria-current={!signup ? 'page' : undefined}>Log in</Link>
            <Link to="/login?signup" aria-current={ signup ? 'page' : undefined}>Create account</Link>
          </nav>
          {signup
            ? <SignupForm key="signup" />
            : <LoginForm  key="login" onForgotOpen={() => setForgotOpen(true)} forgotTriggerRef={forgotTriggerRef} />
          }
        </div>
      </section>

      {forgotOpen && (
        <ForgotModal onClose={() => setForgotOpen(false)} triggerRef={forgotTriggerRef} />
      )}
    </main>
  )
}

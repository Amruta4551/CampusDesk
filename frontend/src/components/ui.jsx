// Shared presentation components. Data access goes through src/api only.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, X } from 'lucide-react'
import api from '../api'

export const home = u => (u.role === 'student' ? '/dashboard' : '/office')

/** Loading / error / success states for any async call. */
export function useAsync(fn, deps = []) {
  const [state, set] = useState({ loading: true })
  const load = useCallback(() => fn().then(data => set({ data })).catch(e => set({ error: e.message })), deps)
  useEffect(() => { load() }, [load])
  return { ...state, reload: load }
}

export function Protected({ roles, children }) {
  const { loading, data: user } = useAsync(api.session)
  if (loading) return <p className="p-10" role="status">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={home(user)} replace />
  return children(user)
}

export function Header({ children, className = '' }) {
  return (
    <div className={`noprint sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-(--line) bg-(--surface) px-4 py-3 ${className}`}>
      <Link to="/" className="flex shrink-0 items-center gap-2 font-bold min-w-0 overflow-hidden"><img src="/logo.png" alt="" className="h-9 w-9 shrink-0" />CampusDesk</Link>
      <div className="flex shrink-0 items-center gap-3">{children}</div>
    </div>
  )
}

export function Modal({ title, onClose, children, className = '' }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={event => {
        event.preventDefault()
        onClose?.()
      }}
      className={className}
      aria-label={title}
    >
      <div className="mb-3 flex justify-between gap-3"><h2 className="text-xl font-bold">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="modal-close-btn"><X size={18} /></button></div>
      {children}
    </dialog>
  )
}

/** Form with labelled fields, native validation, busy and error states. */
export function Form({ fields, submit, label, children, className = '' }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [visiblePasswords, setVisiblePasswords] = useState({})
  const formId = useId()
  async function onSubmit(e) {
    e.preventDefault(); setBusy(true); setError('')
    try { await submit(Object.fromEntries(new FormData(e.currentTarget))) } catch (err) { setError(err.message) }
    setBusy(false)
  }
  return (
    <form onSubmit={onSubmit} className={`grid gap-3 ${className}`.trim()}>
      {fields.map(([name, text, props = {}]) => {
        const { options, ...inputProps } = props
        if (inputProps.type === 'password') {
          const id = `${formId}-${name}`
          const visible = Boolean(visiblePasswords[name])
          return (
            <div key={name} className="grid gap-1 text-sm font-semibold">
              <label htmlFor={id}>{text}</label>
              <span className="form-password-field">
                <input id={id} name={name} required={inputProps.required ?? true} {...inputProps} type={visible ? 'text' : 'password'} />
                <button
                  type="button"
                  className="form-password-toggle"
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  aria-pressed={visible}
                  onClick={() => setVisiblePasswords(current => ({ ...current, [name]: !current[name] }))}
                >
                  {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </span>
            </div>
          )
        }
        return (
          <label key={name} className="grid gap-1 text-sm font-semibold">{text}
            {options ? (
              <select name={name} required={inputProps.required ?? true} {...inputProps}>
                {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            ) : <input name={name} required={inputProps.required ?? true} {...inputProps} />}
          </label>
        )
      })}
      {children}
      {error && <p role="alert" className="font-semibold text-(--red)">{error}</p>}
      <button className="btn p justify-center" disabled={busy}>{busy ? 'Please wait…' : label}</button>
    </form>
  )
}

export function VerifyForm({ initial = '' }) {
  const go = useNavigate()
  return (
    <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); go('/verify?code=' + encodeURIComponent(e.currentTarget.code.value.trim())) }}>
      <input name="code" key={initial} defaultValue={initial} required aria-label="Verification code" placeholder="Verification code" />
      <button className="btn g">Verify</button>
    </form>
  )
}

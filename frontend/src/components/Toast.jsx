import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, CircleX, X } from 'lucide-react'

const ToastContext = createContext(null)

function ToastItem({ toast, onClose }) {
  const Icon = toast.type === 'success'
    ? CheckCircle2
    : toast.type === 'warning'
      ? AlertTriangle
      : CircleX

  return (
    <div
      className={`campus-toast campus-toast--${toast.type}${toast.exiting ? ' campus-toast--exiting' : ''}`}
      role={toast.type === 'success' ? 'status' : 'alert'}
      aria-live={toast.type === 'success' ? 'polite' : 'assertive'}
    >
      <span className="campus-toast-icon" aria-hidden="true"><Icon size={20} /></span>
      <p className="campus-toast-message">{toast.message}</p>
      <button
        type="button"
        className="campus-toast-close"
        aria-label="Dismiss notification"
        onClick={() => onClose(toast.id)}
      >
        <X size={16} />
      </button>
    </div>
  )
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [portalTarget, setPortalTarget] = useState(null)
  const timers = useRef(new Map())
  const activeMessages = useRef(new Set())

  useEffect(() => {
    const updatePortalTarget = () => {
      const openDialogs = document.querySelectorAll('dialog[open]')
      const target = openDialogs[openDialogs.length - 1] || document.body
      setPortalTarget(current => current === target ? current : target)
    }

    updatePortalTarget()
    const observer = new MutationObserver(updatePortalTarget)
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['open'],
      childList: true,
      subtree: true,
    })

    return () => observer.disconnect()
  }, [])

  const closeToast = useCallback(id => {
    const timersForToast = timers.current.get(id)
    if (timersForToast) {
      clearTimeout(timersForToast.exit)
      clearTimeout(timersForToast.remove)
    }
    setToasts(current => current.map(toast =>
      toast.id === id ? { ...toast, exiting: true } : toast
    ))
    const removeTimer = setTimeout(() => {
      timers.current.delete(id)
      setToasts(current => {
        const removed = current.find(toast => toast.id === id)
        if (removed) activeMessages.current.delete(`${removed.type}:${removed.message}`)
        return current.filter(toast => toast.id !== id)
      })
    }, 300)
    timers.current.set(id, { exit: timersForToast?.exit, remove: removeTimer })
  }, [])

  const showToast = useCallback((type, message) => {
    const signature = `${type}:${message}`
    if (activeMessages.current.has(signature)) return

    activeMessages.current.add(signature)
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const exitTimer = setTimeout(() => {
      setToasts(items => items.map(toast =>
        toast.id === id ? { ...toast, exiting: true } : toast
      ))
    }, 2700)
    const removeTimer = setTimeout(() => {
      timers.current.delete(id)
      activeMessages.current.delete(signature)
      setToasts(items => items.filter(toast => toast.id !== id))
    }, 3000)
    timers.current.set(id, { exit: exitTimer, remove: removeTimer })
    setToasts(current => [...current, { id, type, message, exiting: false }])
  }, [])

  useEffect(() => () => {
    timers.current.forEach(({ exit, remove }) => {
      clearTimeout(exit)
      clearTimeout(remove)
    })
    timers.current.clear()
  }, [])

  const value = {
    showSuccess: message => showToast('success', message),
    showError: message => showToast('error', message),
    showWarning: message => showToast('warning', message),
  }

  const toastContainer = (
      <div className="toast-container campus-toast-container" aria-label="Notifications">
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onClose={closeToast} />
        ))}
      </div>
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      {portalTarget && createPortal(toastContainer, portalTarget)}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}

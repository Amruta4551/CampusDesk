import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CircleCheck } from 'lucide-react'
import api from '../api'
import { Form, home } from '../components/ui'
import './auth.css'

const signupFields = [['name', 'Full name'], ['prn', 'PRN', { pattern: '[0-9]{8}[A-Z]', title: '8 digits and a capital letter, e.g. 72210345K' }], ['branch', 'Branch'], ['year', 'Year'], ['div', 'Division'], ['phone', 'Phone', { type: 'tel', pattern: '[+0-9 ]{10,16}', title: '10 to 16 digits' }]]
const credentials = [['email', 'Email', { type: 'email', autoComplete: 'email' }], ['password', 'Password', { type: 'password', minLength: 8 }]]

export default function Auth() {
  const signup = useSearchParams()[0].has('signup')
  const go = useNavigate()
  return (
    <main className="auth-page">
      <aside className="auth-aside">
        <Link to="/" className="auth-brand"><img src="/logo.png" alt="" />CampusDesk</Link>
        <div className="auth-pitch">
          <h1>Every document,<br />one calm desk.</h1>
          {['Track every request live', 'Collect with a one-time code', 'Download PDFs with a verifiable QR'].map(t => <p key={t}><CircleCheck size={16} />{t}</p>)}
        </div>
        <p className="auth-aside-note">Students, staff and admins sign in here.</p>
      </aside>
      <section className="auth-panel">
        <div className="auth-form">
          <h2>Welcome to CampusDesk</h2>
          <p className="auth-subtitle">Log in with your college account, or create a student account.</p>
          <nav className="auth-tabs" aria-label="Account options">
            <Link to="/login" aria-current={!signup ? 'page' : undefined}>Log in</Link>
            <Link to="/login?signup" aria-current={signup ? 'page' : undefined}>Create account</Link>
          </nav>
          <Form key={String(signup)} label={signup ? 'Create account' : 'Log in'} fields={signup ? [...signupFields, ...credentials] : credentials}
          submit={async d => go(home(await api[signup ? 'signup' : 'login'](d)))} />
        </div>
      </section>
    </main>
  )
}

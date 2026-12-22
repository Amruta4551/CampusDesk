import { Link, useSearchParams } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import api from '../api'
import { Header, VerifyForm, useAsync, home } from '../components/ui'
import CertificateViewer from '../components/CertificateViewer'

export function Certificate({ user }) {
  return (
    <>
      <Header><Link to={home(user)}>Back</Link></Header>
      <main className="certificate-page">
        <h1>Certificate preview</h1>
        <p>The certificate template is shown with its built-in sample data.</p>
        <CertificateViewer />
      </main>
    </>
  )
}

function Result({ code }) {
  const { loading, data, error } = useAsync(() => api.verify(code), [code])
  if (loading) return <p role="status">Checking…</p>
  if (error || !data) return <p role="alert" className="card text-(--red)">{error || 'No issued document matches this code. Check it and try again.'}</p>
  return <div className="card border-(--ok)!"><h2 className="mb-3 flex gap-2 text-xl font-bold text-(--ok)"><ShieldCheck />Authentic document</h2><dl className="grid grid-cols-2 gap-3">{Object.entries(data).map(([k, v]) => <div key={k}><dt className="text-sm text-(--muted)">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl></div>
}

export function Verify() {
  const code = useSearchParams()[0].get('code') || ''
  return (
    <>
      <Header><Link to="/login" className="btn p sm">Log in</Link></Header>
      <main className="mx-auto grid max-w-xl gap-5 px-4 py-12"><h1 className="text-3xl font-bold">Is this document genuine?</h1><p>Scan the QR on a CampusDesk PDF, or type its verification code.</p><VerifyForm initial={code} />{code && <Result key={code} code={code} />}</main>
    </>
  )
}

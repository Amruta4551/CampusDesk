import { Link, useParams, useSearchParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { ShieldCheck } from 'lucide-react'
import api from '../api'
import { Header, VerifyForm, useAsync, home } from '../components/ui'

const wording = {
  Bonafide: 'is a bonafide student of this institute.',
  Transcript: 'has requested a transcript of semester-wise marks.',
  'ID Card Reissue': 'has requested a replacement identity card.',
  'Fee Receipt Copy': 'has requested a duplicate fee receipt.',
  'No-Dues': 'has no outstanding dues with the library, laboratories, hostel or accounts section.',
}

export function Certificate({ user }) {
  const { id } = useParams()
  const { loading, data } = useAsync(async () => (await api.requests()).find(r => r.ref === id && r.stage >= 2), [id])
  if (loading) return <p className="p-10" role="status">Loading…</p>
  if (!data) return <p className="p-10">This document is not available yet. <Link to={home(user)}>Go back</Link></p>
  return (
    <>
      <Header><Link to={home(user)}>Back</Link></Header>
      <article className="cert">
        <header className="flex items-center gap-4 border-b border-(--line) pb-4"><img src="/logo.png" alt="College logo" className="h-20 w-20" /><div><h1 className="text-xl font-bold">Sinhgad Technical Education Society</h1><p className="text-sm">Office of the Principal. Demo preview, not a valid certificate.</p></div></header>
        <h2 className="my-8 text-center text-3xl font-bold uppercase">{data.type}</h2>
        <p>This is to certify that <b>{data.name}</b> (PRN {data.prn}), {data.branch}, {wording[data.type]}</p>
        <p className="mt-4">Purpose: {data.purpose}<br />Reference: {data.ref}<br />Requested on: {data.date}</p>
        <footer className="mt-12 flex flex-wrap items-end justify-between gap-4"><div><QRCodeSVG value={`${location.origin}/verify?code=${data.code}`} size={110} /><p className="font-mono">{data.code}</p></div><p className="border-t px-6">Authorised Signatory</p></footer>
      </article>
      <p className="noprint pb-24 text-center"><button className="btn p" onClick={() => print()}>Save as PDF</button></p>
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

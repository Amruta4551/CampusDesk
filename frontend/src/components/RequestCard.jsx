import { ArrowRight, Ban, KeyRound, UserRound } from 'lucide-react'
import api from '../api'
import CertificateViewer from './CertificateViewer'

export const status = r => (r.stage < 0 ? 'Rejected' : api.STAGES[r.stage])
const colour = r => ['#3b82f6', '#b7791f', '#0f766e', '#2f7d4f'][r.stage] ?? '#c0392b'

export default function RequestCard({ r, user, act }) {
  const office = ['staff', 'admin'].includes(user.role)
  return (
    <article className={`card request-card${user.role === 'student' ? ' student-request-card' : ''}${office ? ' office-request-card' : ''}`}>
      <div className="flex flex-wrap justify-between gap-2">
        <div className={office ? 'office-request-heading' : ''}>
          <h3 className="font-bold">{r.type}</h3>
          <p className="text-sm text-(--muted)">{office ? `${r.ref} · ${r.date}${r.purpose ? ` · ${r.purpose}` : ''}` : `${r.ref}, ${r.date}`}</p>
        </div>
        <span className={office ? 'office-request-status' : 'h-fit rounded-full border px-3 text-xs font-bold'} style={office ? { color: colour(r), '--request-status-color': colour(r) } : { color: colour(r) }}>{status(r)}</span>
      </div>
      {office && <p className="office-request-student"><UserRound size={14} />{r.name} · {r.prn}{r.branch ? ` · ${r.branch}` : ''}</p>}
      <ol className={`request-progress${office ? ' office-request-progress' : ''} text-[11px] text-(--muted)`} aria-label="Request progress">
        {api.STAGES.map((s, i) => <li key={s} className="request-progress-stage">
          <span className="request-progress-bar" aria-hidden="true" style={{ backgroundColor: i <= (r.stage < 0 ? 1 : r.stage) ? colour(r) : '#EFE8DC' }} />
          <span className="request-progress-label">{s}</span>
        </li>)}
      </ol>
      {r.reason && <p className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-(--red)"><span className="font-semibold">Rejection reason:</span> {r.reason}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {r.otp && <span className="flex items-center gap-1 rounded-lg border-2 border-dashed border-(--teal) px-3 py-1 font-bold tracking-widest text-(--teal)"><KeyRound size={16} />{r.otp}</span>}
        {office && (r.stage === 0 || r.stage === 1) && <button className="btn p sm office-request-primary" type="button" onClick={() => act('advance', r)}>{r.stage ? 'Mark ready for pickup' : 'Start processing'}<ArrowRight size={14} /></button>}
        {office && r.stage === 2 && <button className="btn p sm office-request-primary office-request-verify" type="button" onClick={() => act('collect', r)}>Verify OTP and hand over<ArrowRight size={14} /></button>}
        {office && r.stage >= 0 && r.stage < 3 && <button className="btn g sm office-request-reject" type="button" onClick={() => act('reject', r)}><Ban size={14} />Reject</button>}
        {r.stage >= 2 && <CertificateViewer />}
        {!office && r.stage < 0 && <button className="btn p sm" type="button" onClick={() => act('apply-again', r)}>Apply again</button>}
        <button className="btn g sm" type="button" onClick={() => act('details', r)}>View details</button>
      </div>
    </article>
  )
}

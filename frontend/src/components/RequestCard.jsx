import { KeyRound } from 'lucide-react'
import api from '../api'
import CertificateViewer from './CertificateViewer'

export const status = r => (r.stage < 0 ? 'Rejected' : api.STAGES[r.stage])
const colour = r => ['#3b82f6', '#b7791f', '#0f766e', '#2f7d4f'][r.stage] ?? '#c0392b'

export default function RequestCard({ r, user, act }) {
  const office = ['staff', 'admin'].includes(user.role)
  return (
    <article className={`card request-card${user.role === 'student' ? ' student-request-card' : ''}`}>
      <div className="flex flex-wrap justify-between gap-2">
        <div><h3 className="font-bold">{r.type}</h3><p className="text-sm text-(--muted)">{r.ref}, {r.date}{user.role !== 'student' && `, ${r.name} (${r.prn})`}</p></div>
        <span className="h-fit rounded-full border px-3 text-xs font-bold" style={{ color: colour(r) }}>{status(r)}</span>
      </div>
      <ol className="my-3 grid grid-cols-4 gap-1 text-[11px] text-(--muted)">
        {api.STAGES.map((s, i) => <li key={s} className="border-t-4 pt-1" style={{ borderColor: i <= (r.stage < 0 ? 1 : r.stage) ? colour(r) : 'var(--line)' }}>{s}</li>)}
      </ol>
      {r.reason && <p className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-(--red)">{r.reason}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {r.otp && <span className="flex items-center gap-1 rounded-lg border-2 border-dashed border-(--teal) px-3 py-1 font-bold tracking-widest text-(--teal)"><KeyRound size={16} />{r.otp}</span>}
        {office && (r.stage === 0 || r.stage === 1) && <button className="btn p sm" onClick={() => act('advance', r)}>{r.stage ? 'Mark ready for pickup' : 'Start processing'}</button>}
        {office && r.stage === 2 && <button className="btn p sm" onClick={() => act('collect', r)}>Verify OTP and hand over</button>}
        {office && r.stage >= 0 && r.stage < 3 && <button className="btn g sm" onClick={() => act('reject', r)}>Reject</button>}
        {r.stage >= 2 && <CertificateViewer />}
        <button className="btn g sm" onClick={() => act('details', r)}>View details</button>
      </div>
    </article>
  )
}

// Student dashboard and office console share one screen, switched by role.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, FileText, GraduationCap, IdCard, Receipt, ClipboardCheck, Check, Clock } from 'lucide-react'
import api from '../api'
import { Header, Modal, Form, useAsync } from '../components/ui'
import RequestCard, { status } from '../components/RequestCard'
import OtpBoxes from '../components/OtpBoxes'

const icons = [FileText, GraduationCap, IdCard, Receipt, ClipboardCheck]

export default function Console({ user }) {
  const student = user.role === 'student'
  const go = useNavigate()
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState('')
  const q = useAsync(async () => ({
    requests: await api.requests(),
    me: await api.session(),
    students: student ? [] : await api.students(),
    notes: student ? await api.notifications() : [],
  }))
  if (q.loading) return <p className="p-10" role="status">Loading…</p>
  if (q.error) return <p className="p-10" role="alert">{q.error} <button className="btn g" onClick={q.reload}>Try again</button></p>
  const { requests, me, students, notes } = q.data

  const close = () => setModal(null)
  const done = async message => { close(); await q.reload(); setToast(message) }
  const act = async (type, r) => {
    if (type !== 'advance') return setModal({ type, r })
    try { await api.advance(r.ref); await done(r.ref + ' updated') } catch (e) { setToast(e.message) }
  }
  const unread = notes.filter(n => !n.read).length
  const names = ['All', ...api.STAGES, 'Rejected']
  const count = n => requests.filter(r => n === 'All' || status(r) === n).length
  const shown = requests.filter(r => (filter === 'All' || status(r) === filter) && `${r.name} ${r.prn} ${r.ref}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <>
      <Header>
        {student && <button className="relative" aria-label={`Notifications, ${unread} unread`} onClick={async () => { setModal({ type: 'notes' }); await api.readNotifications(); q.reload() }}><Bell />{unread > 0 && <span className="absolute -top-2 -right-2 rounded-full bg-(--red) px-1.5 text-xs text-white">{unread}</span>}</button>}
        <span className="hidden sm:inline">{me.name}</span>
        <button className="btn g sm" onClick={async () => { await api.logout(); go('/') }}>Log out</button>
      </Header>
      <main className="mx-auto grid max-w-6xl gap-5 p-4 pb-24">
        <div className="rounded-2xl bg-(--deep) p-7 text-(--deep-ink)"><p>{student ? 'Student dashboard' : 'Office console'}</p><h1 className="text-3xl font-bold">Hello, {me.name.split(' ')[0]}</h1><p>{student ? `PRN ${me.prn}, ${me.branch}, ${me.year}` : `Role: ${me.role}`}</p></div>
        <p role="status" className="font-semibold text-(--ok) empty:hidden">{toast}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{names.map(n => <button key={n} className="card text-left" aria-pressed={filter === n} onClick={() => setFilter(n)}><b className="block text-2xl">{count(n)}</b>{n}</button>)}</div>
        {student ? (
          <section><h2 className="mb-3 text-xl font-bold">Apply for a document</h2>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">{Object.entries(api.TYPES).map(([type, days], i) => { const Icon = icons[i]; return <button key={type} className="card text-left" onClick={() => setModal({ type: 'apply', doc: type, days })}><Icon className="mb-2 text-(--accent)" /><b className="block">{type}</b><small>{days} working day{days > 1 && 's'}</small></button> })}</div>
          </section>
        ) : <input type="search" aria-label="Search requests" placeholder="Search by name, PRN or reference" value={query} onChange={e => setQuery(e.target.value)} />}
        <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
          <section className="grid gap-3"><h2 className="text-xl font-bold">{student ? 'My applications' : 'Document requests'}</h2>
            {shown.length ? shown.map(r => <RequestCard key={r.ref} r={r} user={me} act={act} />) : <p className="card">No requests match. Choose “All” to see everything.</p>}
          </section>
          <aside className="grid gap-3">
            {student ? (<>
              <div className="card"><b>{me.name}</b><p className="text-sm">{me.email}<br />Year {me.year}, division {me.div}<br />{me.phone}</p><button className="btn g sm mt-3" onClick={() => setModal({ type: 'phone' })}>Edit phone</button></div>
              <div className="card"><b>Profile approval</b>{api.ROLES.map((role, i) => <p key={role} className="mt-2 flex items-center gap-2 capitalize">{i < me.approved ? <Check className="text-(--ok)" /> : <Clock className="text-(--amber)" />}{role}</p>)}</div>
            </>) : (
              <div className="card"><b>Profile approvals</b>{students.map(s => <div key={s.prn} className="mt-3 border-t border-(--line) pt-3"><p>{s.name}<br /><small>{s.approved} of 3 approved</small></p>{s.approved < 3 && (me.role === 'admin' || api.ROLES[s.approved] === me.role) && <button className="btn p sm mt-1" onClick={async () => { await api.approve(s.prn); done(s.name + ' approved') }}>Approve as {api.ROLES[s.approved]}</button>}</div>)}</div>
            )}
          </aside>
        </div>
      </main>
      {modal?.type === 'apply' && <Modal title={'Apply for ' + modal.doc} onClose={close}><p className="mb-3">Usually ready in {modal.days} working days.</p><Form label="Send request" fields={[['purpose', 'Purpose', { minLength: 3 }]]} submit={async d => { await api.create({ type: modal.doc, ...d }); await done('Request sent') }} /></Modal>}
      {modal?.type === 'reject' && <Modal title={'Reject ' + modal.r.ref} onClose={close}><Form label="Reject request" fields={[['reason', 'Reason the student will see', { minLength: 3 }]]} submit={async d => { await api.reject({ ref: modal.r.ref, ...d }); await done('Request rejected') }} /></Modal>}
      {modal?.type === 'collect' && <Modal title="Verify pickup OTP" onClose={close}><p className="mb-3">{modal.r.type} for {modal.r.name}. Ask the student for the code.</p><OtpBoxes submit={async otp => { await api.collect({ ref: modal.r.ref, otp }); await done('Marked as collected') }} /></Modal>}
      {modal?.type === 'phone' && <Modal title="Edit phone" onClose={close}><Form label="Save phone" fields={[['phone', 'Phone', { type: 'tel', pattern: '[+0-9 ]{10,16}', defaultValue: me.phone }]]} submit={async d => { await api.updatePhone(d); await done('Phone saved') }} /></Modal>}
      {modal?.type === 'details' && <Modal title={modal.r.type} onClose={close}><p>{modal.r.ref}, requested {modal.r.date}</p><p>Status: <b>{status(modal.r)}</b></p><p>Purpose: {modal.r.purpose}</p>{modal.r.otp && <p>OTP: <b>{modal.r.otp}</b></p>}</Modal>}
      {modal?.type === 'notes' && <Modal title="Notifications" onClose={close}>{notes.length ? notes.map((n, i) => <p key={i} className="border-b border-(--line) py-2">{n.text}</p>) : <p>Nothing new yet.</p>}</Modal>}
    </>
  )
}

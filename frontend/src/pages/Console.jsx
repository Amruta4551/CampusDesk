// Student dashboard and office console share one screen, switched by role.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, FileText, GraduationCap, IdCard, Receipt, ClipboardCheck, Check, Clock, Activity, PackageCheck, CircleCheck, CircleX, Plus, ChevronDown, Pencil, Inbox, Sun, LogOut, Search, KeyRound } from 'lucide-react'
import api from '../api'
import { Header, Modal, Form, useAsync } from '../components/ui'
import RequestCard, { status } from '../components/RequestCard'
import OtpBoxes from '../components/OtpBoxes'
import './student.css'

const icons = [FileText, GraduationCap, IdCard, Receipt, ClipboardCheck]
const documentInfo = {
  Bonafide: 'Proof of enrolment',
  Transcript: 'Semester-wise marks',
  'ID Card Reissue': 'Lost or damaged card',
  'Fee Receipt Copy': 'Duplicate receipt',
  'No-Dues': 'Clearance certificate',
}

/* ─── Add Staff modal ───────────────────────────────────────────────
   Fetches departments + designations from GET /api/department/ when it
   opens, so dropdowns are never hardcoded.
   Sends: email, name, phone, designation, departmentId
   Does NOT send: role (backend assigns "staff"), employeeId (not accepted)
   On success the backend emails the new staff member a password-setup link.
─────────────────────────────────────────────────────────────────── */
function AddStaffModal({ onClose, onDone }) {
  const [depts,       setDepts]       = useState([])
  const [designations, setDesignations] = useState([])
  const [loadErr,     setLoadErr]     = useState('')
  const [submitErr,   setSubmitErr]   = useState('')
  const [busy,        setBusy]        = useState(false)
  const [success,     setSuccess]     = useState(false)
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [loadAttempt, setLoadAttempt] = useState(0)

  // Fetch departments + designations from real endpoint on open
  useEffect(() => {
    let active = true
    setLoadingOptions(true)
    setLoadErr('')
    setDepts([])
    setDesignations([])

    api.getDepartments()
      .then(({ departments, designations }) => {
        if (!active) return
        if (!departments.length || !designations.length) {
          throw new Error('Departments or designations are not configured. Please contact the college office.')
        }
        setDepts(departments)
        setDesignations(designations)
      })
      .catch(err => {
        if (!active) return
        setDepts([])
        setDesignations([])
        setLoadErr(err.message || 'Could not load department data.')
      })
      .finally(() => {
        if (active) setLoadingOptions(false)
      })

    return () => { active = false }
  }, [loadAttempt])

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true); setSubmitErr('')
    const data = Object.fromEntries(new FormData(e.currentTarget))
    try {
      await api.addStaff(data)
      setSuccess(true)
    } catch (err) {
      setSubmitErr(err.message)
    }
    setBusy(false)
  }

  return (
    <Modal title="Add staff member" onClose={onClose}>
      {success ? (
        <div className="grid gap-3">
          <p role="status" className="font-semibold text-(--ok)">
            Staff member added. An invitation email has been sent with a link to set their password.
          </p>
          <button className="btn p justify-center" onClick={onDone}>Done</button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-3" noValidate>
          {loadErr && <p role="alert" className="font-semibold text-(--red)">{loadErr}</p>}
          {loadErr && (
            <button
              type="button"
              className="btn p justify-center"
              onClick={() => setLoadAttempt(attempt => attempt + 1)}
              disabled={loadingOptions}
            >
              Retry loading options
            </button>
          )}

          {/* name */}
          <label className="grid gap-1 text-sm font-semibold">Full name
            <input name="name" required autoComplete="name" />
          </label>

          {/* email */}
          <label className="grid gap-1 text-sm font-semibold">College email
            <input name="email" type="email" required autoComplete="email" />
          </label>

          {/* phone */}
          <label className="grid gap-1 text-sm font-semibold">Mobile number
            <input name="phone" type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10}
              title="Enter exactly 10 digits" required />
          </label>

          {/* designation — from /department/ response, never hardcoded */}
          <label className="grid gap-1 text-sm font-semibold">Designation
            <select name="designation" required defaultValue=""
              disabled={loadingOptions || Boolean(loadErr) || !designations.length}>
              <option value="" disabled>
                {loadingOptions ? 'Loading designations…' : loadErr ? 'Designations unavailable' : 'Select designation…'}
              </option>
              {designations.map(d => (
                <option key={d.value ?? d} value={d.value ?? d}>{d.label ?? d}</option>
              ))}
            </select>
          </label>

          {/* departmentId — from /department/ response */}
          <label className="grid gap-1 text-sm font-semibold">Department
            <select name="departmentId" required defaultValue=""
              disabled={loadingOptions || Boolean(loadErr) || !depts.length}>
              <option value="" disabled>
                {loadingOptions ? 'Loading departments…' : loadErr ? 'Departments unavailable' : 'Select department…'}
              </option>
              {depts.map(d => (
                <option key={d._id ?? d.id ?? d} value={d._id ?? d.id ?? d}>
                  {d.name ?? d}
                </option>
              ))}
            </select>
          </label>

          {submitErr && <p role="alert" className="font-semibold text-(--red)">{submitErr}</p>}

          <button className="btn p justify-center"
            disabled={busy || loadingOptions || Boolean(loadErr) || !depts.length || !designations.length}>
            {busy ? 'Please wait…' : 'Add staff member'}
          </button>
        </form>
      )}
    </Modal>
  )
}

export default function Console({ user }) {
  const student = user.role === 'student'
  const go = useNavigate()
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState('')
  const [profileMenu, setProfileMenu] = useState(false)
  const profileMenuRef = useRef(null)
  useEffect(() => {
    if (!profileMenu) return undefined
    const closeOutside = event => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setProfileMenu(false)
    }
    const closeWithEscape = event => {
      if (event.key === 'Escape') setProfileMenu(false)
    }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeWithEscape)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeWithEscape)
    }
  }, [profileMenu])
  const today = new Date()
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset())
  const q = useAsync(async () => ({
    requests: await api.requests(),
    me: await api.session(),
    students: student ? [] : await api.students(),
    staff: user.role === 'admin' ? await api.staffList() : [],
    notes: student ? await api.notifications() : [],
  }))
  if (q.loading) return <p className="p-10" role="status">Loading…</p>
  if (q.error) return <p className="p-10" role="alert">{q.error} <button className="btn g" onClick={q.reload}>Try again</button></p>
  const { requests, me, students, staff, notes } = q.data

  const close = () => setModal(null)
  const done = async message => { close(); await q.reload(); setToast(message) }
  const act = async (type, r) => {
    if (type === 'apply-again') return setModal({ type: 'apply', doc: r.type, days: api.TYPES[r.type], prefillPurpose: r.purpose })
    if (type !== 'advance') return setModal({ type, r })
    try { await api.advance(r.ref); await done(r.ref + ' updated') } catch (e) { setToast(e.message) }
  }
  const unread = notes.filter(n => !n.read).length
  const names = ['All', ...api.STAGES, 'Rejected']
  const count = n => requests.filter(r => n === 'All' || status(r) === n).length
  const shown = requests.filter(r => {
    const matchesStatus = filter === 'All' || (filter === 'Active' ? r.stage >= 0 && r.stage < 3 : status(r) === filter)
    return matchesStatus && `${r.name} ${r.prn} ${r.ref}`.toLowerCase().includes(query.toLowerCase())
  })

  return (
    <>
      <Header className={student ? 'student-header' : 'office-header'}>
        {student ? (
          <div className="student-header-actions">
            <button className="student-notifications" aria-label={`Notifications, ${unread} unread`} onClick={async () => { setModal({ type: 'notes' }); await api.readNotifications(); q.reload() }}>
              <Bell size={17} />{unread > 0 && <span>{unread}</span>}
            </button>
            <div className="student-profile-menu" ref={profileMenuRef}>
              <button className="student-avatar-button" aria-expanded={profileMenu} onClick={() => setProfileMenu(open => !open)}>
                <span className="student-avatar">{me.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}</span><ChevronDown size={13} />
              </button>
              {profileMenu && <div className="student-menu">
                <p>{me.name}</p>
                <button onClick={() => { setProfileMenu(false); setModal({ type: 'phone' }) }}><Pencil size={14} /> Edit profile</button>
                <button onClick={async () => { await api.logout(); go('/') }}>Log out</button>
              </div>}
            </div>
          </div>
        ) : (
          <div className="office-profile-menu" ref={profileMenuRef}>
            <button className="office-profile-trigger" aria-expanded={profileMenu} onClick={() => setProfileMenu(open => !open)}>
              <span>{me.name.trim().charAt(0).toUpperCase()}</span><ChevronDown size={16} />
            </button>
            {profileMenu && <div className="office-profile-dropdown">
              <b>{me.name}</b>
              <button onClick={async () => { setProfileMenu(false); await api.logout(); go('/') }}><LogOut size={14} /> Log out</button>
            </div>}
          </div>
        )}
      </Header>
      {student ? (
        <main className="student-dashboard">
          <section className="student-welcome">
            <p className="student-eyebrow">Student dashboard</p>
            <h1>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {me.name.split(' ')[0]}</h1>
            <div className="student-meta"><span>PRN <b>{me.prn}</b></span><span>Branch <b>{me.branch}</b></span><span>Year <b>{me.year}</b></span></div>
          </section>
          <p role="status" className="student-toast">{toast}</p>
          <div className="student-content-grid">
            <div className="student-main-column">
              <section className="student-stats" aria-label="Application summary">
                {[
                  { label: 'Active', value: requests.filter(r => r.stage >= 0 && r.stage < 3).length, Icon: Activity, tone: 'amber' },
                  { label: 'Ready for Pickup', value: requests.filter(r => r.stage === 2).length, Icon: PackageCheck, tone: 'teal' },
                  { label: 'Completed', value: requests.filter(r => r.stage === 3).length, Icon: CircleCheck, tone: 'green' },
                  { label: 'Rejected', value: requests.filter(r => r.stage < 0).length, Icon: CircleX, tone: 'red' },
                ].map(({ label, value, Icon, tone }) => <button key={label} className="student-stat" onClick={() => setFilter(label === 'Completed' ? 'Collected' : label)}>
                  <span className={`student-stat-icon ${tone}`}><Icon size={15} /></span><b>{value}</b><span>{label}</span>
                </button>)}
              </section>
              <section className="student-documents">
                <h2>Apply for a document</h2>
                <div className="student-document-grid">{Object.entries(api.TYPES).map(([type, days], i) => { const Icon = icons[i]; return <button key={type} className="student-document" onClick={() => setModal({ type: 'apply', doc: type, days })}>
                  <span className="student-document-icon"><Icon size={17} /></span>
                  <span className="student-document-copy"><b>{type}</b><small>{documentInfo[type]}</small><small className="student-turnaround"><Clock size={11} /> {days} working day{days > 1 && 's'}</small></span>
                  <Plus className="student-document-plus" size={14} />
                </button> })}</div>
              </section>
              <section className="student-applications">
                <h2>My Applications</h2>
                <div className="student-request-list">{shown.length ? shown.map(r => <RequestCard key={r.ref} r={r} user={me} act={act} />) : <p className="student-empty">No applications match this status.</p>}</div>
              </section>
            </div>
            <aside className="student-side-column">
              <section className="student-profile-card">
                <div className="student-profile-heading"><span className="student-avatar">{me.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}</span><div><b>{me.name}</b><small>{me.email}</small></div></div>
                <dl>
                  <div><dt>PRN</dt><dd>{me.prn}</dd></div>
                  <div><dt>Branch</dt><dd>{me.branch}</dd></div>
                  <div><dt>Year / Div</dt><dd>{me.year} / {me.div}</dd></div>
                  <div><dt>Phone</dt><dd>{me.phone}</dd></div>
                </dl>
                <button className="student-edit-profile" onClick={() => setModal({ type: 'phone' })}><Pencil size={12} /> Edit profile</button>
              </section>
              <section className="student-approval-card">
                <h2>Profile approval</h2>
                <div className="student-approval-steps">{api.ROLES.map((role, i) => {
                  const approved = i < me.approved
                  const current = i === me.approved
                  return <div key={role} className="student-approval-step">
                    <span className={approved ? 'approved' : current ? 'pending' : ''}>{approved ? <Check size={14} /> : current ? <Clock size={14} /> : <Clock size={14} />}</span>
                    <b>{role === 'hod' ? 'HOD' : role[0].toUpperCase() + role.slice(1)}</b>
                    <small>{approved ? 'Approved' : 'Pending'}</small>
                  </div>
                })}</div>
              </section>
            </aside>
          </div>
        </main>
      ) : (
        <main className="office-dashboard">
          <section className="office-welcome">
            <div className="office-welcome-copy">
              <p>OFFICE CONSOLE</p>
              <h1>Hello, {me.role === 'admin' ? 'Admin' : me.role === 'hod' ? 'HOD' : me.role === 'principal' ? 'Principal' : 'Staff'}</h1>
              <div className="office-badges">
                <span>Role <b>{me.role === 'hod' ? 'HOD' : me.role[0].toUpperCase() + me.role.slice(1)}</b></span>
                <span>Open <b>{requests.filter(r => r.stage >= 0 && r.stage < 3).length}</b></span>
              </div>
            </div>
            <span className="office-ring office-ring-large" aria-hidden="true" />
            <span className="office-ring office-ring-small" aria-hidden="true" />
          </section>
          <p role="status" className="office-toast">{toast}</p>
          <section className="office-summary" aria-label="Request summary">
            {[
              { label: 'Requested', value: count('Requested'), Icon: Inbox, tone: 'blue' },
              { label: 'Processing', value: count('Processing'), Icon: Sun, tone: 'orange' },
              { label: 'Ready for Pickup', value: count('Ready for Pickup'), Icon: PackageCheck, tone: 'teal' },
              { label: 'Collected', value: count('Collected'), Icon: CircleCheck, tone: 'green' },
              { label: 'Rejected', value: count('Rejected'), Icon: CircleX, tone: 'red' },
            ].map(({ label, value, Icon, tone }) => <button key={label} className="office-summary-card" aria-pressed={filter === label} onClick={() => setFilter(label)}>
              <span className={`office-summary-icon ${tone}`}><Icon size={15} strokeWidth={1.8} /></span>
              <b>{value}</b>
              <span className="office-summary-label">{label}</span>
            </button>)}
          </section>
          <div className="office-content-grid">
            <section className="office-requests">
              <div className="office-requests-heading">
                <h2>Document requests</h2>
                {me.role === 'admin' && <button className="btn p" onClick={() => setModal({ type: 'addStaff' })}>Add staff member</button>}
              </div>
              <div className="office-controls">
                <label className="office-search">
                  <Search size={20} aria-hidden="true" />
                  <input type="search" aria-label="Search requests" placeholder="Search by name, PRN or reference" value={query} onChange={e => setQuery(e.target.value)} />
                </label>
              </div>
              <nav className="office-filters" aria-label="Filter document requests">
                {names.map(name => <button key={name} className={filter === name ? 'active' : ''} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}
              </nav>
              {shown.length ? shown.map(r => <RequestCard key={r.ref} r={r} user={me} act={act} />) : <p className="card">No requests match. Choose “All” to see everything.</p>}
            </section>
            <aside className="office-sidebar">
              <section className="office-counter-card">
                <h3><KeyRound size={16} aria-hidden="true" /> At the counter</h3>
                <p>Ask the student to open their dashboard and read out the 6-digit OTP. Enter it with “Verify OTP” to hand over the document.</p>
              </section>
              <section className="office-approvals card">
                <h3>Profile approvals</h3>
                <p className="office-approval-subtitle">Staff, then HOD, then Principal</p>
                {students.map(s => <div key={s.prn} className="office-approval-student">
                  <p className="office-approval-name">{s.name}</p>
                  <p className="office-approval-detail">{s.prn} · {s.branch}</p>
                  <div className="office-approval-stages">
                    {api.ROLES.map((role, i) => {
                      const approved = i < s.approved
                      const label = role === 'hod' ? 'HOD' : role[0].toUpperCase() + role.slice(1)
                      return <span key={role} className={approved ? 'approved' : 'pending'}>
                        {approved ? <CircleCheck size={14} /> : <Clock size={14} />}
                        {label}
                      </span>
                    })}
                  </div>
                  {s.approved < 3 && (me.role === 'admin' || api.ROLES[s.approved] === me.role) && <button className="btn p sm mt-1" onClick={async () => { await api.approve(s.prn); done(s.name + ' approved') }}>Approve as {api.ROLES[s.approved] === 'hod' ? 'HOD' : api.ROLES[s.approved][0].toUpperCase() + api.ROLES[s.approved].slice(1)}</button>}
                </div>)}
              </section>
              {me.role === 'admin' && <section className="card">
                <b>Staff members</b>
                {staff.length ? staff.map(s => <div key={s.employeeId} className="office-staff-member">
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-(--muted)">Employee ID: {s.employeeId}<br />Role: {s.role.toUpperCase()}<br />Department: {s.department || '—'}</p>
                </div>) : <p className="mt-2 text-sm text-(--muted)">No staff members added yet.</p>}
              </section>}
            </aside>
          </div>
        </main>
      )}
      {modal?.type === 'apply' && <Modal title={'Apply for ' + modal.doc} onClose={close}><p className="mb-3">Usually ready in {modal.days} working days.</p><Form label="Send request" fields={[['purpose', 'Purpose', { minLength: 3, defaultValue: modal.prefillPurpose ?? '' }]]} submit={async d => { await api.create({ type: modal.doc, ...d }); await done('Request sent') }} /></Modal>}
      {modal?.type === 'reject' && <Modal title={'Reject ' + modal.r.ref} onClose={close}><Form label="Reject request" fields={[['reason', 'Reason the student will see', { minLength: 3 }]]} submit={async d => { await api.reject({ ref: modal.r.ref, ...d }); await done('Request rejected') }} /></Modal>}
      {modal?.type === 'collect' && <Modal title="Verify pickup OTP" onClose={close}><p className="mb-3">{modal.r.type} for {modal.r.name}. Ask the student for the code.</p><OtpBoxes submit={async otp => { await api.collect({ ref: modal.r.ref, otp }); await done('Marked as collected') }} /></Modal>}
      {modal?.type === 'addStaff' && me.role === 'admin' && (
        <AddStaffModal onClose={close} onDone={async () => { await done('Staff member added successfully') }} />
      )}
      {modal?.type === 'phone' && <Modal title="Edit profile" onClose={close}><Form label="Save profile" fields={[['phone', 'Phone', { type: 'tel', pattern: '[+0-9 ]{10,16}', defaultValue: me.phone }]]} submit={async d => { await api.updatePhone(d); await done('Phone saved') }} /></Modal>}
      {modal?.type === 'details' && <Modal title={modal.r.type} onClose={close}><p>{modal.r.ref}, requested {modal.r.date}</p><p>Status: <b>{status(modal.r)}</b></p><p>Purpose: {modal.r.purpose}</p>{modal.r.otp && <p>OTP: <b>{modal.r.otp}</b></p>}</Modal>}
      {modal?.type === 'notes' && <Modal title="Notifications" onClose={close}>{notes.length ? notes.map((n, i) => <p key={i} className="border-b border-(--line) py-2">{n.text}</p>) : <p>Nothing new yet.</p>}</Modal>}
    </>
  )
}

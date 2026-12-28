import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api'
import SectionBanner from '../../components/SectionBanner'
import { Form, Modal, useAsync } from '../../components/ui'
import OfficeHeader from '../../components/OfficeHeader'
import OtpBoxes from '../../components/OtpBoxes'
import RequestCard, { status } from '../../components/RequestCard'
import { useToast } from '../../components/Toast'
import '../student.css'

export default function DocumentsPage({ user }) {
  const headingRef = useRef(null)
  const { showError, showSuccess } = useToast()
  const { loading, data: requests, error, reload } = useAsync(api.requests)
  const [modal, setModal] = useState(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  async function complete(message) {
    setModal(null)
    await reload()
    showSuccess(message)
  }

  async function act(type, request) {
    if (type !== 'advance') {
      setModal({ type, request })
      return
    }
    try {
      await api.advance(request.ref)
      await complete(`${request.ref} updated`)
    } catch (err) {
      showError(err.message)
    }
  }

  return (
    <>
      <OfficeHeader user={user} />
      <main className="office-section-page">
        <Link className="office-back-link" to="/office">← Back to dashboard</Link>
        <SectionBanner
          label="ADMINISTRATION"
          title="Documents"
          subtitle="Review document requests"
          pill={{ label: 'Role', value: 'Admin' }}
          headingRef={headingRef}
        />
        <div className="office-section-content">
          {loading ? <p role="status">Loading…</p> : error ? (
            <div>
              <p role="alert" className="font-semibold text-(--red)">{error}</p>
              <button type="button" className="btn g mt-2" onClick={reload}>Try again</button>
            </div>
          ) : (
            <div className="grid gap-3">
              {requests.length
                ? requests.map(request => <RequestCard key={request.ref} r={request} user={user} act={act} />)
                : <p className="text-sm text-(--muted)">No document requests available.</p>}
            </div>
          )}
        </div>
      </main>
      {modal?.type === 'reject' && (
        <Modal title={`Reject ${modal.request.ref}`} onClose={() => setModal(null)}>
          <Form label="Reject request" fields={ [['reason', 'Reason the student will see', { minLength: 3 }]] } submit={async fields => {
            await api.reject({ ref: modal.request.ref, ...fields })
            await complete('Request rejected')
          }} />
        </Modal>
      )}
      {modal?.type === 'collect' && (
        <Modal title="Verify pickup OTP" onClose={() => setModal(null)}>
          <p className="mb-3">{modal.request.type} for {modal.request.name}. Ask the student for the code.</p>
          <OtpBoxes submit={async otp => {
            await api.collect({ ref: modal.request.ref, otp })
            await complete('Marked as collected')
          }} />
        </Modal>
      )}
      {modal?.type === 'details' && (
        <Modal title={modal.request.type} onClose={() => setModal(null)}>
          <p>{modal.request.ref}, requested {modal.request.date}</p>
          <p>Status: <b>{status(modal.request)}</b></p>
          <p>Purpose: {modal.request.purpose}</p>
          {modal.request.otp && <p>OTP: <b>{modal.request.otp}</b></p>}
        </Modal>
      )}
      {modal?.type === 'apply-again' && (
        <Modal title={`Apply for ${modal.request.type}`} onClose={() => setModal(null)}>
          <p className="mb-3">Usually ready in {api.TYPES[modal.request.type]} working days.</p>
          <Form label="Send request" fields={ [['purpose', 'Purpose', { minLength: 3, defaultValue: modal.request.purpose ?? '' }]] } submit={async fields => {
            await api.create({ type: modal.request.type, ...fields })
            await complete('Request sent')
          }} />
        </Modal>
      )}
    </>
  )
}

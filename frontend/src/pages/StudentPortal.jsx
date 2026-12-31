import { useEffect, useState } from 'react'
import api from '../api'
import { Modal } from '../components/ui'
import OfficeHeader from '../components/OfficeHeader'
import { useToast } from '../components/Toast'
import './student.css'

const formatDate = value => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

const formatTime = value => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

const formatDeliveryMode = mode =>
  mode === 'HARD_COPY' ? 'Hard Copy' : 'Soft Copy'

const formatStatusLabel = status =>
  String(status || 'PENDING')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, char => char.toUpperCase())

const statusBadgeClass = status =>
  ['APPROVED', 'ISSUED', 'COLLECTED', 'VALID'].includes(status)
    ? 'admin-status-badge is-active'
    : 'admin-status-badge'

function getProfilePreview(sourceKey, user) {
  if (!user || !sourceKey) return ''
  const map = {
    name: user.name,
    email: user.email,
    phone: user.phone,
    prn: user.prn,
    departmentId: user.branch,
    currentYear: user.year || user.currentYear,
    admissionYear: user.admissionYear,
    passoutYear: user.passoutYear,
  }
  return map[sourceKey] ? String(map[sourceKey]) : ''
}

function getApproverName(task) {
  if (task?.actedBy?.staffProfile?.name) return task.actedBy.staffProfile.name
  if (task?.actedBy?.role === 'admin') return 'Admin'
  if (task?.actedBy?.email) return task.actedBy.email
  return ''
}

export default function StudentPortal({ user }) {
  const { showSuccess, showError, showWarning } = useToast()

  const [tab, setTab] = useState('apply') // 'apply' | 'applications'
  const [documents, setDocuments] = useState([])
  const [applications, setApplications] = useState([])
  const [issuedByAppId, setIssuedByAppId] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  // Dynamic Apply Form modal
  const [formDoc, setFormDoc] = useState(null)
  const [formLoading, setFormLoading] = useState(false)
  const [formValues, setFormValues] = useState({})
  const [files, setFiles] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Cancel confirmation modal
  const [cancelTarget, setCancelTarget] = useState(null)

  // Pickup OTP display modal
  const [otpInfo, setOtpInfo] = useState(null) // { docName, documentNumber, otp, expiresAt }

  async function loadDocuments() {
    setLoading(true)
    setError('')
    try {
      const res = await api.getDocuments({ isActive: true, limit: 50 })
      setDocuments(res.documents || [])
    } catch (err) {
      setError(err.message || 'Could not load available documents.')
    } finally {
      setLoading(false)
    }
  }

  async function loadMyApplications() {
    setLoading(true)
    setError('')
    try {
      const [appsRes, issuedList] = await Promise.all([
        api.getMyApplications({ page: 1, limit: 25 }),
        api.getMyIssuedDocuments().catch(() => []),
      ])
      setApplications(appsRes.applications || [])

      const lookup = {}
      ;(issuedList || []).forEach(doc => {
        const appId = doc?.application?._id || doc?.application
        if (appId) lookup[String(appId)] = doc
      })
      setIssuedByAppId(lookup)
    } catch (err) {
      setError(err.message || 'Could not load your applications.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'apply') loadDocuments()
    else loadMyApplications()
  }, [tab])

  async function openApplyForm(doc) {
    setFormLoading(true)
    setFormError('')
    setFormValues({})
    setFiles({})
    setFormDoc({ _id: doc._id, name: doc.name, deliveryMode: doc.deliveryMode, formFields: [] })
    try {
      const fullForm = await api.getDocumentForm(doc._id)
      const defaults = {}
      ;(fullForm.formFields || []).forEach(field => {
        if (field.source === 'manual' && field.fieldType?.inputType === 'checkbox') {
          defaults[field.fieldKey] = false
        }
      })
      setFormValues(defaults)
      setFormDoc(fullForm)
    } catch (err) {
      setFormDoc(null)
      showError(err.message || 'Could not load application form.')
    } finally {
      setFormLoading(false)
    }
  }

  function updateFieldValue(key, value) {
    setFormValues(prev => ({ ...prev, [key]: value }))
  }

  async function handleSubmitApplication(e) {
    e.preventDefault()
    if (!formDoc) return
    setFormError('')

    const payloadData = {}
    const payloadFiles = {}

    for (const field of formDoc.formFields || []) {
      if (field.source === 'studentProfile') continue
      const inputType = field.fieldType?.inputType || 'text'

      if (inputType === 'file') {
        const file = files[field.fieldKey]
        if (field.required && !file) {
          setFormError(`Please upload ${field.label}.`)
          showWarning(`Please upload ${field.label}.`)
          return
        }
        if (file) payloadFiles[field.fieldKey] = file
        continue
      }

      const raw = formValues[field.fieldKey]
      if (inputType === 'checkbox') {
        const checked = Boolean(raw)
        if (field.required && !checked) {
          setFormError(`Please check ${field.label}.`)
          return
        }
        payloadData[field.fieldKey] = checked
        continue
      }

      const isBlank = raw === undefined || raw === null || String(raw).trim() === ''
      if (field.required && isBlank) {
        setFormError(`${field.label} is required.`)
        showWarning(`${field.label} is required.`)
        return
      }
      if (!isBlank) {
        payloadData[field.fieldKey] = inputType === 'number' ? Number(raw) : String(raw).trim()
      }
    }

    setSubmitting(true)
    try {
      await api.submitApplication({
        documentId: formDoc._id,
        deliveryMode: formDoc.deliveryMode || 'SOFT_COPY',
        formData: payloadData,
        files: payloadFiles,
      })
      showSuccess('Application submitted successfully.')
      setFormDoc(null)
      setFormValues({})
      setFiles({})
      setTab('applications')
    } catch (err) {
      setFormError(err.message || 'Could not submit application.')
      showError(err.message || 'Could not submit application.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget?._id) return
    setBusyId(cancelTarget._id)
    try {
      await api.cancelApplication(cancelTarget._id)
      showSuccess('Application cancelled.')
      setCancelTarget(null)
      await loadMyApplications()
    } catch (err) {
      showError(err.message || 'Could not cancel application.')
    } finally {
      setBusyId('')
    }
  }

  async function handleGenerateOtp(app, issuedDoc) {
    if (!issuedDoc?._id) {
      showError('Pickup record is not ready yet. Please refresh.')
      return
    }
    setBusyId(app._id)
    try {
      const res = await api.generateCollectionOtp(issuedDoc._id)
      setOtpInfo({
        docName: app.document?.name || 'Certificate',
        documentNumber: res?.documentNumber || issuedDoc.documentNumber || '',
        otp: res?.otp || '',
        expiresAt: res?.expiresAt || '',
      })
      showSuccess('Pickup OTP generated.')
    } catch (err) {
      showError(err.message || 'Could not generate OTP.')
    } finally {
      setBusyId('')
    }
  }

  async function copyOtp() {
    if (!otpInfo?.otp) return
    try {
      await navigator.clipboard.writeText(otpInfo.otp)
      showSuccess('OTP copied.')
    } catch {
      showWarning('Could not copy automatically. Read the code from the box.')
    }
  }

  function getIssuedDoc(app) {
    return app?.issuedDocument || issuedByAppId[String(app?._id)] || null
  }

  function canCancel(app) {
    if (app?.status !== 'PENDING') return false
    const tasks = Array.isArray(app?.tasks) ? app.tasks : []
    return !tasks.some(t => t.status === 'APPROVED' || t.status === 'REJECTED')
  }

  return (
    <div className="min-h-screen">
      <OfficeHeader user={user} />

      <main className="max-w-5xl mx-auto px-4 py-6 grid gap-5">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold">Student Dashboard</h1>
          <p className="text-sm opacity-75">
            {user?.name || 'Student'}
            {user?.prn ? ` • ${user.prn}` : ''}
            {user?.branch ? ` • ${user.branch}` : ''}
          </p>
        </div>

        <section className="card office-department-panel flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={tab === 'apply' ? 'btn p' : 'btn'}
              onClick={() => setTab('apply')}
            >
              Available Certificates
            </button>
            <button
              type="button"
              className={tab === 'applications' ? 'btn p' : 'btn'}
              onClick={() => setTab('applications')}
            >
              My Applications
            </button>
          </div>
          <button
            type="button"
            className="office-department-clear"
            onClick={() => (tab === 'apply' ? loadDocuments() : loadMyApplications())}
            disabled={loading}
          >
            Refresh
          </button>
        </section>

        {error && (
          <p role="alert" className="font-semibold text-(--red)">
            {error}
          </p>
        )}

        {loading ? (
          <section className="card office-department-panel">
            <p className="text-sm opacity-75">Loading…</p>
          </section>
        ) : tab === 'apply' ? (
          documents.length === 0 ? (
            <section className="card office-department-panel">
              <p className="text-sm opacity-75">No certificates are open for application right now.</p>
            </section>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {documents.map(doc => (
                <section
                  key={doc._id}
                  className="card office-department-panel flex flex-col justify-between gap-3"
                >
                  <div className="grid gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-bold">{doc.name}</h2>
                      <span className="admin-status-badge is-active">
                        {formatDeliveryMode(doc.deliveryMode)}
                      </span>
                    </div>
                    {doc.code && (
                      <p className="text-xs opacity-65 font-mono">{doc.code}</p>
                    )}
                    {doc.description && (
                      <p className="text-sm opacity-80">{doc.description}</p>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      className="btn p"
                      onClick={() => openApplyForm(doc)}
                    >
                      Apply
                    </button>
                  </div>
                </section>
              ))}
            </div>
          )
        ) : applications.length === 0 ? (
          <section className="card office-department-panel">
            <p className="text-sm opacity-75">You haven&apos;t submitted any applications yet.</p>
          </section>
        ) : (
          <div className="grid gap-3">
            {applications.map(app => {
              const issuedDoc = getIssuedDoc(app)
              const tasks = [...(app.tasks || [])].sort((a, b) => a.stageNumber - b.stageNumber)
              const isSoftIssued =
                app.deliveryMode === 'SOFT_COPY' &&
                app.status === 'ISSUED' &&
                issuedDoc?.status !== 'REVOKED' &&
                issuedDoc?.fileUrl
              const isHardReady =
                app.deliveryMode === 'HARD_COPY' &&
                app.status === 'AWAITING_COLLECTION' &&
                issuedDoc?._id

              return (
                <section key={app._id} className="card office-department-panel grid gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="grid gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-bold">{app.document?.name || 'Certificate'}</h2>
                        <span className={statusBadgeClass(app.status)}>
                          {formatStatusLabel(app.status)}
                        </span>
                      </div>
                      <p className="text-xs opacity-75">
                        {formatDeliveryMode(app.deliveryMode)}
                        {' '}• Submitted {formatDate(app.submittedAt)}
                        {issuedDoc?.documentNumber ? ` • Doc No: ${issuedDoc.documentNumber}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {canCancel(app) && (
                        <button
                          type="button"
                          className="btn"
                          disabled={busyId === app._id}
                          onClick={() => setCancelTarget(app)}
                        >
                          Cancel
                        </button>
                      )}
                      {isSoftIssued && (
                        <a
                          href={issuedDoc.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn p"
                        >
                          Open / Download PDF
                        </a>
                      )}
                      {isHardReady && (
                        <button
                          type="button"
                          className="btn p"
                          disabled={busyId === app._id}
                          onClick={() => handleGenerateOtp(app, issuedDoc)}
                        >
                          {busyId === app._id ? 'Generating…' : 'Get Pickup OTP'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Stage progress list */}
                  {tasks.length > 0 && (
                    <div className="grid gap-2 pt-2 border-t">
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {tasks.map(task => {
                          const approverName = getApproverName(task)
                          return (
                            <div
                              key={task._id || task.stageNumber}
                              className="border rounded-lg p-2.5 grid gap-0.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold">
                                  Stage {task.stageNumber}: {task.stageName}
                                </span>
                                <span className={statusBadgeClass(task.status)}>
                                  {formatStatusLabel(task.status)}
                                </span>
                              </div>
                              <p className="opacity-70">
                                {task.designation || (task.approverRole === 'admin' ? 'Admin' : 'Staff')}
                              </p>
                              {approverName && (
                                <p className="opacity-80">
                                  By {approverName}
                                  {task.actedAt ? ` • ${formatDate(task.actedAt)}` : ''}
                                </p>
                              )}
                              {task.remarks && (
                                <p className="opacity-80 italic">“{task.remarks}”</p>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {app.status === 'REJECTED' && app.rejectionReason && (
                    <p className="text-sm font-semibold text-(--red)">
                      Reason: {app.rejectionReason}
                    </p>
                  )}

                  {app.status === 'APPROVED' && (
                    <p className="text-xs opacity-75">
                      All approval stages are complete. Waiting for final staff to{' '}
                      {app.deliveryMode === 'SOFT_COPY'
                        ? 'issue your PDF.'
                        : 'mark your hard copy ready for pickup.'}
                    </p>
                  )}

                  {app.status === 'AWAITING_COLLECTION' && (
                    <p className="text-xs opacity-75">
                      Ready at the counter. Click <strong>Get Pickup OTP</strong> and tell the 6-digit code to the staff member when collecting your certificate.
                    </p>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </main>

      {/* Dynamic Application Form Modal */}
      {formDoc && (
        <Modal
          title={`Apply: ${formDoc.name}`}
          onClose={() => { if (!submitting) setFormDoc(null) }}
        >
          {formLoading ? (
            <p className="text-sm opacity-75">Loading form fields…</p>
          ) : (
            <form onSubmit={handleSubmitApplication} className="grid gap-3">
              <p className="text-xs opacity-75">
                Delivery mode: <strong>{formatDeliveryMode(formDoc.deliveryMode)}</strong>
              </p>

              {(formDoc.formFields || []).map(field => {
                const inputType = field.fieldType?.inputType || 'text'
                const validation = field.fieldType?.validation || {}

                if (field.source === 'studentProfile') {
                  const preview = getProfilePreview(field.sourceKey, user)
                  return (
                    <div key={field.fieldKey} className="grid gap-1 text-sm">
                      <span className="font-semibold">{field.label}</span>
                      <div className="border rounded px-3 py-2 text-xs opacity-80">
                        {preview || 'Auto-filled from your student profile on submit'}
                      </div>
                    </div>
                  )
                }

                if (inputType === 'file') {
                  const pickedFile = files[field.fieldKey]
                  return (
                    <label key={field.fieldKey} className="grid gap-1 text-sm font-semibold">
                      <span>
                        {field.label} {field.required ? '*' : ''}
                      </span>
                      <input
                        type="file"
                        required={field.required}
                        onChange={e =>
                          setFiles(prev => ({
                            ...prev,
                            [field.fieldKey]: e.target.files?.[0] || null,
                          }))
                        }
                      />
                      {pickedFile && (
                        <span className="text-xs font-normal opacity-75">
                          Selected: {pickedFile.name}
                        </span>
                      )}
                    </label>
                  )
                }

                if (inputType === 'textarea') {
                  return (
                    <label key={field.fieldKey} className="grid gap-1 text-sm font-semibold">
                      <span>
                        {field.label} {field.required ? '*' : ''}
                      </span>
                      <textarea
                        rows={3}
                        required={field.required}
                        minLength={validation.minLength}
                        maxLength={validation.maxLength}
                        value={formValues[field.fieldKey] ?? ''}
                        onChange={e => updateFieldValue(field.fieldKey, e.target.value)}
                      />
                    </label>
                  )
                }

                if (inputType === 'select') {
                  return (
                    <label key={field.fieldKey} className="grid gap-1 text-sm font-semibold">
                      <span>
                        {field.label} {field.required ? '*' : ''}
                      </span>
                      <select
                        required={field.required}
                        value={formValues[field.fieldKey] ?? ''}
                        onChange={e => updateFieldValue(field.fieldKey, e.target.value)}
                      >
                        <option value="">Select {field.label}…</option>
                        {(field.options || []).map(opt => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                }

                if (inputType === 'checkbox') {
                  return (
                    <label key={field.fieldKey} className="flex items-center gap-2 text-sm font-semibold">
                      <input
                        type="checkbox"
                        checked={Boolean(formValues[field.fieldKey])}
                        onChange={e => updateFieldValue(field.fieldKey, e.target.checked)}
                      />
                      <span>
                        {field.label} {field.required ? '*' : ''}
                      </span>
                    </label>
                  )
                }

                return (
                  <label key={field.fieldKey} className="grid gap-1 text-sm font-semibold">
                    <span>
                      {field.label} {field.required ? '*' : ''}
                    </span>
                    <input
                      type={inputType}
                      required={field.required}
                      min={validation.min}
                      max={validation.max}
                      minLength={validation.minLength}
                      maxLength={validation.maxLength}
                      pattern={validation.pattern || undefined}
                      value={formValues[field.fieldKey] ?? ''}
                      onChange={e => updateFieldValue(field.fieldKey, e.target.value)}
                    />
                  </label>
                )
              })}

              {formError && (
                <p role="alert" className="text-sm font-semibold text-(--red)">
                  {formError}
                </p>
              )}

              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  className="btn"
                  disabled={submitting}
                  onClick={() => setFormDoc(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn p"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting…' : 'Submit Application'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {/* Cancel confirmation modal */}
      {cancelTarget && (
        <Modal
          title="Cancel Application?"
          onClose={() => { if (!busyId) setCancelTarget(null) }}
        >
          <div className="grid gap-4">
            <p className="text-sm">
              Cancel your pending request for <strong>{cancelTarget.document?.name || 'this certificate'}</strong>?
              This cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                className="btn"
                disabled={Boolean(busyId)}
                onClick={() => setCancelTarget(null)}
              >
                Keep
              </button>
              <button
                type="button"
                className="btn p"
                disabled={Boolean(busyId)}
                onClick={handleConfirmCancel}
              >
                {busyId ? 'Cancelling…' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Pickup OTP display modal */}
      {otpInfo && (
        <Modal
          title="Pickup OTP"
          onClose={() => setOtpInfo(null)}
        >
          <div className="grid gap-4 text-center">
            <p className="text-sm opacity-80">
              Show or tell this code to the staff member at the counter to collect{' '}
              <strong>{otpInfo.docName}</strong>.
            </p>
            <div className="border rounded-lg py-4 px-6 font-mono text-3xl font-bold tracking-widest">
              {otpInfo.otp}
            </div>
            <div className="text-xs opacity-75 grid gap-1">
              {otpInfo.documentNumber && <p>Doc No: {otpInfo.documentNumber}</p>}
              {otpInfo.expiresAt && (
                <p>Expires at {formatTime(otpInfo.expiresAt)} (valid for 30 minutes)</p>
              )}
              <p>Keep this open at the counter, or generate a new code anytime before pickup.</p>
            </div>
            <div className="flex gap-2 justify-center">
              <button type="button" className="btn" onClick={copyOtp}>
                Copy OTP
              </button>
              <button type="button" className="btn p" onClick={() => setOtpInfo(null)}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

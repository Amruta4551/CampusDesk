import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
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

const formatDeliveryMode = mode =>
  mode === 'HARD_COPY' ? 'Hard Copy' : 'Soft Copy'

const getStatusBadgeClass = status => {
  if (['APPROVED', 'ISSUED', 'COLLECTED', 'VALID'].includes(status)) {
    return 'admin-status-badge is-active'
  }
  return 'admin-status-badge'
}

const formatStatusLabel = status =>
  String(status || 'PENDING')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, char => char.toUpperCase())

function isStaffOrAdminUser(user) {
  const role = String(user?.role || '').trim().toLowerCase()
  return role === 'staff' || role === 'admin'
}

function canIssueApplication(user) {
  return isStaffOrAdminUser(user)
}

function renderSubmittedValue(rawVal, field, student) {
  if (field?.source === 'studentProfile' && field?.sourceKey === 'departmentId') {
    return student?.departmentId?.name || String(rawVal || '—')
  }
  if (rawVal && typeof rawVal === 'object' && rawVal.url) {
    return (
      <a
        href={rawVal.url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline font-semibold"
      >
        {rawVal.originalName || 'View uploaded file'}
      </a>
    )
  }
  if (typeof rawVal === 'boolean') return rawVal ? 'Yes' : 'No'
  if (rawVal === null || rawVal === undefined || String(rawVal).trim() === '') return '—'
  return String(rawVal)
}

function buildSubmittedRows(application) {
  if (!application) return []
  const formData =
    application.formData && typeof application.formData === 'object'
      ? application.formData
      : {}
  const fields = Array.isArray(application.document?.formFields)
    ? application.document.formFields
    : []
  const usedKeys = new Set()
  const rows = fields.map(field => {
    usedKeys.add(field.fieldKey)
    return {
      key: field.fieldKey,
      label: field.label || field.fieldKey,
      value: renderSubmittedValue(formData[field.fieldKey], field, application.student),
    }
  })

  Object.entries(formData).forEach(([key, val]) => {
    if (usedKeys.has(key)) return
    rows.push({
      key,
      label: key
        .replace(/([A-Z])/g, ' $1')
        .replace(/[_-]+/g, ' ')
        .replace(/^./, c => c.toUpperCase()),
      value: renderSubmittedValue(val, null, application.student),
    })
  })

  return rows
}

export default function StaffApprovals({ user, onLogout }) {
  const { showSuccess, showError, showWarning } = useToast()

  const [tab, setTab] = useState('pending') // 'pending' | 'issue' | 'history'
  const [staffProfile, setStaffProfile] = useState(null)
  const [pendingTasks, setPendingTasks] = useState([])
  const [historyTasks, setHistoryTasks] = useState([])
  const [issueApps, setIssueApps] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  // Keeps newly created IssuedDocument IDs in memory right after marking Hard Copy ready
  const [localIssuedDocs, setLocalIssuedDocs] = useState({})

  // Review / Approve / Reject modal
  const [reviewTask, setReviewTask] = useState(null)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [remarks, setRemarks] = useState('')
  const [decisionError, setDecisionError] = useState('')

  // Confirmation modal for issuing soft copy / marking hard copy ready
  const [confirmIssue, setConfirmIssue] = useState(null) // { app, mode: 'SOFT_COPY' | 'HARD_COPY' }

  // Counter OTP verification modal (works for both card-level and standalone toolbar trigger)
  const [otpModalApp, setOtpModalApp] = useState(null) // null | { _id: '' } | appObj
  const [otpValue, setOtpValue] = useState('')
  const [manualIssuedId, setManualIssuedId] = useState('')
  const [otpError, setOtpError] = useState('')

  const canVerifyOtp = isStaffOrAdminUser(user)

  async function refreshActiveTab() {
    if (tab === 'pending') await loadPending()
    else if (tab === 'issue') await loadIssueQueue()
    else await loadHistory()
  }

  async function loadPending() {
    setLoading(true)
    setError('')
    try {
      const requests = [api.getMyApprovalTasks({ status: 'PENDING', page: 1, limit: 25 })]
      if (user?.role === 'staff' && !staffProfile) {
        requests.push(api.getStaffProfile().catch(() => null))
      }
      const [taskRes, profileRes] = await Promise.all(requests)
      setPendingTasks(taskRes.tasks || [])
      if (profileRes) setStaffProfile(profileRes)
    } catch (err) {
      setError(err.message || 'Could not load pending approvals.')
    } finally {
      setLoading(false)
    }
  }

  async function loadIssueQueue() {
    setLoading(true)
    setError('')
    try {
      const requests = [
        api.getApplications({ status: 'APPROVED', page: 1, limit: 50 }),
        api.getApplications({ status: 'AWAITING_COLLECTION', page: 1, limit: 50 }),
      ]
      if (user?.role === 'staff' && !staffProfile) {
        requests.push(api.getStaffProfile().catch(() => null))
      }
      const [approvedRes, awaitingRes, profileRes] = await Promise.all(requests)
      if (profileRes) setStaffProfile(profileRes)

      const merged = [
        ...(approvedRes.applications || []),
        ...(awaitingRes.applications || []),
      ]
      const unique = Array.from(new Map(merged.map(item => [item._id, item])).values())
      setIssueApps(unique)
    } catch (err) {
      setError(err.message || 'Could not load ready-to-issue applications.')
    } finally {
      setLoading(false)
    }
  }

  async function loadHistory() {
    setLoading(true)
    setError('')
    try {
      const res = await api.getMyApprovalTasks({ status: 'COMPLETED', page: 1, limit: 25 })
      setHistoryTasks(res.tasks || [])
    } catch (err) {
      setError(err.message || 'Could not load approval history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'pending') loadPending()
    else if (tab === 'issue') loadIssueQueue()
    else loadHistory()
  }, [tab])

  async function openReview(taskId) {
    setReviewLoading(true)
    setDecisionError('')
    setRemarks('')
    setReviewTask({ _id: taskId, loading: true })
    try {
      const fullTask = await api.getApprovalTaskById(taskId)
      setReviewTask(fullTask)
    } catch (err) {
      setReviewTask(null)
      showError(err.message || 'Could not load task details.')
    } finally {
      setReviewLoading(false)
    }
  }

  async function handleApprove() {
    if (!reviewTask?._id) return
    setBusyId(reviewTask._id)
    setDecisionError('')
    try {
      const res = await api.approveTask(reviewTask._id, remarks)
      const isFinalApproved = !res?.nextTask && res?.application?.status === 'APPROVED'
      setReviewTask(null)
      setRemarks('')

      if (isFinalApproved) {
        showSuccess('Final stage approved. You can now issue the document.')
        setTab('issue')
      } else {
        showSuccess(`Stage approved. Forwarded to Stage ${res?.nextTask?.stageNumber ?? 'next'}.`)
        await loadPending()
      }
    } catch (err) {
      setDecisionError(err.message || 'Approval failed.')
    } finally {
      setBusyId('')
    }
  }

  async function handleReject() {
    if (!reviewTask?._id) return
    if (!remarks.trim()) {
      setDecisionError('Please enter a reason before rejecting.')
      showWarning('Rejection reason is required.')
      return
    }
    setBusyId(reviewTask._id)
    setDecisionError('')
    try {
      await api.rejectTask(reviewTask._id, remarks)
      setReviewTask(null)
      setRemarks('')
      showSuccess('Application rejected.')
      await loadPending()
    } catch (err) {
      setDecisionError(err.message || 'Rejection failed.')
    } finally {
      setBusyId('')
    }
  }

  async function handleConfirmIssue() {
    if (!confirmIssue?.app?._id) return
    const { app, mode } = confirmIssue
    setBusyId(app._id)
    try {
      if (mode === 'SOFT_COPY') {
        const res = await api.issueSoftCopy(app._id)
        const issuedDoc = res?.issuedDocument
        if (issuedDoc) {
          setLocalIssuedDocs(prev => ({ ...prev, [app._id]: issuedDoc }))
        }
        showSuccess('Soft-copy PDF generated and issued.')
      } else {
        const res = await api.issueHardCopy(app._id)
        const issuedDoc = res?.issuedDocument
        if (issuedDoc) {
          setLocalIssuedDocs(prev => ({ ...prev, [app._id]: issuedDoc }))
        }
        showSuccess('Marked ready for pickup. Student can now view their OTP.')
      }
      setConfirmIssue(null)
      await loadIssueQueue()
    } catch (err) {
      showError(err.message || 'Could not issue document.')
    } finally {
      setBusyId('')
    }
  }

  function openOtpModal(app = null) {
    const knownId = app
      ? app?.issuedDocument?.documentNumber ||
        app?.issuedDocumentId ||
        app?.issuedDocument?._id ||
        localIssuedDocs[app?._id]?._id ||
        app?._id ||
        ''
      : ''
    setOtpModalApp(app || { _id: 'manual' })
    setOtpValue('')
    setManualIssuedId(knownId)
    setOtpError('')
  }

  async function handleVerifyOtp(e) {
    e.preventDefault()
    if (!otpModalApp || !canVerifyOtp) return
    const identifier = manualIssuedId.trim()
    const cleanOtp = otpValue.trim()

    if (!identifier) {
      setOtpError('Enter the Document No, Issued Document ID, or Application ID.')
      return
    }
    if (!/^\d{6}$/.test(cleanOtp)) {
      setOtpError('Enter the 6-digit OTP shown in the student login.')
      return
    }

    const lockKey = otpModalApp._id || 'otp'
    setBusyId(lockKey)
    setOtpError('')
    try {
      await api.verifyCollectionOtp(identifier, cleanOtp)
      showSuccess('OTP verified. Document marked as Collected.')
      setOtpModalApp(null)
      setOtpValue('')
      setManualIssuedId('')
      await refreshActiveTab()
    } catch (err) {
      setOtpError(err.message || 'OTP verification failed.')
    } finally {
      setBusyId('')
    }
  }

  const submittedRows = buildSubmittedRows(reviewTask?.application)
  const visibleIssueApps = canIssueApplication(user) ? issueApps : []
  const hasPrefilledId = Boolean(
    otpModalApp &&
      otpModalApp._id !== 'manual' &&
      (otpModalApp.issuedDocument?.documentNumber ||
        otpModalApp.issuedDocumentId ||
        otpModalApp.issuedDocument?._id ||
        localIssuedDocs[otpModalApp._id]?._id)
  )

  return (
    <div className="min-h-screen">
      <OfficeHeader user={user} onLogout={onLogout} />

      <main className="max-w-5xl mx-auto px-4 py-6 grid gap-5">
        <div className="grid gap-1">
          <Link to="/office" className="text-sm font-semibold underline w-fit">
            ← Back to dashboard
          </Link>
          <h1 className="text-2xl font-bold">Approvals &amp; Issuance</h1>
          {staffProfile && (
            <p className="text-sm opacity-75">
              {staffProfile.name} • {staffProfile.designation}
              {staffProfile.branch ? ` • ${staffProfile.branch}` : ''}
            </p>
          )}
        </div>

        <section className="card office-department-panel flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={tab === 'pending' ? 'btn p' : 'btn'}
              onClick={() => setTab('pending')}
            >
              Pending Approvals
            </button>
            <button
              type="button"
              className={tab === 'issue' ? 'btn p' : 'btn'}
              onClick={() => setTab('issue')}
            >
              Issue &amp; Pickup
            </button>
            <button
              type="button"
              className={tab === 'history' ? 'btn p' : 'btn'}
              onClick={() => setTab('history')}
            >
              History
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canVerifyOtp && (
              <button
                type="button"
                className="btn p"
                onClick={() => openOtpModal(null)}
                disabled={loading || Boolean(busyId)}
              >
                Verify Pickup OTP
              </button>
            )}
            <button
              type="button"
              className="office-department-clear"
              onClick={refreshActiveTab}
              disabled={loading}
            >
              Refresh
            </button>
          </div>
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
        ) : tab === 'pending' ? (
          pendingTasks.length === 0 ? (
            <section className="card office-department-panel">
              <p className="text-sm opacity-75">No pending approvals waiting for you right now.</p>
            </section>
          ) : (
            <div className="grid gap-3">
              {pendingTasks.map(task => {
                const app = task.application
                return (
                  <section
                    key={task._id}
                    className="card office-department-panel flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="grid gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-bold">{app?.document?.name || 'Certificate Request'}</h2>
                        <span className={getStatusBadgeClass(task.status)}>
                          Stage {task.stageNumber}: {task.stageName}
                        </span>
                      </div>
                      <p className="text-sm opacity-80">
                        {app?.student?.name || 'Student'}
                        {app?.student?.prn ? ` (${app.student.prn})` : ''}
                        {app?.student?.departmentId?.name ? ` • ${app.student.departmentId.name}` : ''}
                      </p>
                      <p className="text-xs opacity-70">
                        {formatDeliveryMode(app?.deliveryMode)} • Submitted {formatDate(app?.submittedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn p"
                      onClick={() => openReview(task._id)}
                    >
                      Review
                    </button>
                  </section>
                )
              })}
            </div>
          )
        ) : tab === 'issue' ? (
          visibleIssueApps.length === 0 ? (
            <section className="card office-department-panel">
              <p className="text-sm opacity-75">
                No approved documents are waiting for issuance or pickup right now.
              </p>
            </section>
          ) : (
            <div className="grid gap-3">
              {visibleIssueApps.map(app => {
                const isSoft = app.deliveryMode === 'SOFT_COPY'
                const isApproved = app.status === 'APPROVED'
                const isAwaiting = app.status === 'AWAITING_COLLECTION'
                const localDoc = localIssuedDocs[app._id]
                const docNumber = app.issuedDocument?.documentNumber || localDoc?.documentNumber

                return (
                  <section
                    key={app._id}
                    className="card office-department-panel flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="grid gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-bold">{app.document?.name || 'Certificate'}</h2>
                        <span className={getStatusBadgeClass(app.status)}>
                          {formatStatusLabel(app.status)}
                        </span>
                      </div>
                      <p className="text-sm opacity-80">
                        {app.student?.name || 'Student'}
                        {app.student?.prn ? ` (${app.student.prn})` : ''}
                        {app.student?.departmentId?.name ? ` • ${app.student.departmentId.name}` : ''}
                      </p>
                      <p className="text-xs opacity-70">
                        {formatDeliveryMode(app.deliveryMode)}
                        {docNumber ? ` • Doc No: ${docNumber}` : ''}
                        {' '}• Submitted {formatDate(app.submittedAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {isApproved && isSoft && (
                        <button
                          type="button"
                          className="btn p"
                          disabled={busyId === app._id}
                          onClick={() => setConfirmIssue({ app, mode: 'SOFT_COPY' })}
                        >
                          Issue Soft Copy
                        </button>
                      )}
                      {isApproved && !isSoft && (
                        <button
                          type="button"
                          className="btn p"
                          disabled={busyId === app._id}
                          onClick={() => setConfirmIssue({ app, mode: 'HARD_COPY' })}
                        >
                          Mark Ready for Pickup
                        </button>
                      )}
                      {isAwaiting && canVerifyOtp && (
                        <button
                          type="button"
                          className="btn p"
                          disabled={busyId === app._id}
                          onClick={() => openOtpModal(app)}
                        >
                          Verify Pickup OTP
                        </button>
                      )}
                    </div>
                  </section>
                )
              })}
            </div>
          )
        ) : historyTasks.length === 0 ? (
          <section className="card office-department-panel">
            <p className="text-sm opacity-75">No completed approvals yet.</p>
          </section>
        ) : (
          <div className="grid gap-3">
            {historyTasks.map(task => {
              const app = task.application
              return (
                <section
                  key={task._id}
                  className="card office-department-panel flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="grid gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold">{app?.document?.name || 'Certificate'}</h2>
                      <span className={getStatusBadgeClass(task.status)}>
                        {formatStatusLabel(task.status)}
                      </span>
                    </div>
                    <p className="text-sm opacity-80">
                      {app?.student?.name || 'Student'}
                      {app?.student?.prn ? ` (${app.student.prn})` : ''}
                      {' '}• Stage {task.stageNumber}: {task.stageName}
                    </p>
                    <p className="text-xs opacity-70">
                      Decided {formatDate(task.actedAt)}
                      {task.actedBy?.staffProfile?.name ? ` by ${task.actedBy.staffProfile.name}` : ''}
                      {task.remarks ? ` • “${task.remarks}”` : ''}
                    </p>
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </main>

      {/* Review & Approve/Reject modal */}
      {reviewTask && (
        <Modal
          title={reviewTask.application?.document?.name || 'Review Application'}
          onClose={() => {
            if (!busyId) setReviewTask(null)
          }}
        >
          {reviewLoading ? (
            <p className="text-sm opacity-75">Loading application details…</p>
          ) : (
            <div className="grid gap-4">
              <div className="grid gap-1 text-sm">
                <p><strong>Student:</strong> {reviewTask.application?.student?.name || '—'}</p>
                <p><strong>PRN:</strong> {reviewTask.application?.student?.prn || '—'}</p>
                <p><strong>Department:</strong> {reviewTask.application?.student?.departmentId?.name || '—'}</p>
                <p><strong>Delivery Mode:</strong> {formatDeliveryMode(reviewTask.application?.deliveryMode)}</p>
                <p><strong>Current Stage:</strong> Stage {reviewTask.stageNumber} — {reviewTask.stageName}</p>
              </div>

              {submittedRows.length > 0 && (
                <div className="grid gap-2">
                  <p className="text-xs font-bold uppercase opacity-70">Submitted Details</p>
                  <div className="grid gap-2">
                    {submittedRows.map(row => (
                      <div key={row.key} className="flex justify-between gap-4 text-sm border-b pb-1">
                        <span className="opacity-75">{row.label}</span>
                        <span className="text-right font-medium">{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <label className="grid gap-1 text-sm font-semibold">
                Remarks (optional for Approve, required for Reject)
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={e => setRemarks(e.target.value)}
                  placeholder="Enter verification note or rejection reason…"
                />
              </label>

              {decisionError && (
                <p role="alert" className="text-sm font-semibold text-(--red)">
                  {decisionError}
                </p>
              )}

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  className="btn"
                  disabled={busyId === reviewTask._id}
                  onClick={handleReject}
                >
                  {busyId === reviewTask._id ? 'Working…' : 'Reject'}
                </button>
                <button
                  type="button"
                  className="btn p"
                  disabled={busyId === reviewTask._id}
                  onClick={handleApprove}
                >
                  {busyId === reviewTask._id ? 'Working…' : 'Approve'}
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* Confirmation modal for Soft / Hard Copy issuance */}
      {confirmIssue && (
        <Modal
          title={confirmIssue.mode === 'SOFT_COPY' ? 'Issue Soft Copy?' : 'Mark Ready for Pickup?'}
          onClose={() => {
            if (!busyId) setConfirmIssue(null)
          }}
        >
          <div className="grid gap-4">
            <p className="text-sm">
              {confirmIssue.mode === 'SOFT_COPY'
                ? `Generate the official PDF certificate for ${confirmIssue.app.student?.name || 'this student'} and make it available in their login?`
                : `Mark ${confirmIssue.app.document?.name || 'this document'} ready for counter pickup? The student will then see a 6-digit OTP inside their login.`}
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                className="btn"
                disabled={Boolean(busyId)}
                onClick={() => setConfirmIssue(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn p"
                disabled={Boolean(busyId)}
                onClick={handleConfirmIssue}
              >
                {busyId ? 'Please wait…' : 'Confirm'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Counter OTP Verification modal */}
      {otpModalApp && (
        <Modal
          title="Verify Pickup OTP"
          onClose={() => {
            if (!busyId) setOtpModalApp(null)
          }}
        >
          <form onSubmit={handleVerifyOtp} className="grid gap-3">
            {!hasPrefilledId && (
              <label className="grid gap-1 text-sm font-semibold">
                Document No / Issued Document ID / Application ID
                <input
                  value={manualIssuedId}
                  onChange={e => setManualIssuedId(e.target.value)}
                  placeholder="Enter Document No or ID"
                  required
                />
              </label>
            )}

            <label className="grid gap-1 text-sm font-semibold">
              6-digit OTP
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={otpValue}
                onChange={e => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="tracking-widest font-mono text-lg"
                required
              />
            </label>

            {otpError && (
              <p role="alert" className="text-sm font-semibold text-(--red)">
                {otpError}
              </p>
            )}

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                className="btn"
                disabled={Boolean(busyId)}
                onClick={() => setOtpModalApp(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn p"
                disabled={Boolean(busyId)}
              >
                {busyId ? 'Verifying…' : 'Verify & Mark Collected'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

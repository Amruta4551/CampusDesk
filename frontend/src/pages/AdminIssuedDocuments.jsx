import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Download,
  CheckCircle2,
  XCircle,
  X,
  Copy,
  Check,
} from 'lucide-react'
import api from '../api'
import OfficeHeader from '../components/OfficeHeader'
import './AdminPages.css'

const ISSUED_STATUSES = ['ISSUED', 'AWAITING_COLLECTION', 'COLLECTED']

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'ISSUED', label: 'Issued (Soft Copy)' },
  { value: 'AWAITING_COLLECTION', label: 'Awaiting Pickup (Hard Copy)' },
  { value: 'COLLECTED', label: 'Collected' },
]

function getDocumentLink(app) {
  if (app?.issuedDocument?.fileUrl) return app.issuedDocument.fileUrl
  if (app?.fileUrl) return app.fileUrl
  if (app?.documentUrl) return app.documentUrl
  const issuedId = app?.issuedDocument?._id || app?.issuedDocumentId
  if (issuedId) return api.getIssuedDocumentDownloadUrl(issuedId)
  return ''
}

function isHardCopyApp(app) {
  const mode = String(app?.deliveryMode || '').toUpperCase()
  if (mode === 'HARD_COPY') return true
  if (mode === 'SOFT_COPY') return false
  return app?.status === 'AWAITING_COLLECTION'
}

function getDeliveryLabel(app) {
  const mode = String(app?.deliveryMode || '').toUpperCase()
  if (mode === 'HARD_COPY') return 'Hard Copy'
  if (mode === 'SOFT_COPY') return 'Soft Copy'
  return ''
}

function formatStatusLabel(status) {
  if (!status) return ''
  return String(status)
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1))
    .join(' ')
}

export default function AdminIssuedDocuments({ user }) {
  const navigate = useNavigate()
  const listRequestRef = useRef(0)

  const [lookupId, setLookupId] = useState('')
  const [lookupResult, setLookupResult] = useState(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [lookupError, setLookupError] = useState('')
  const [copiedKey, setCopiedKey] = useState('')

  // Applications that have reached issuance/collection stages
  const [issuedApps, setIssuedApps] = useState([])
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [loadingList, setLoadingList] = useState(false)
  const [listError, setListError] = useState('')

  // OTP Verification Modal
  const [showOtpModal, setShowOtpModal] = useState(false)
  const [otpTarget, setOtpTarget] = useState(null)
  const [otpDocId, setOtpDocId] = useState('')
  const [otpValue, setOtpValue] = useState('')
  const [otpBusy, setOtpBusy] = useState(false)
  const [otpMsg, setOtpMsg] = useState('')
  const [otpTone, setOtpTone] = useState('info')

  useEffect(() => {
    fetchIssuedApplications(statusFilter)
  }, [statusFilter])

  const fetchIssuedApplications = async (targetStatus = statusFilter) => {
    const reqId = ++listRequestRef.current
    setLoadingList(true)
    setListError('')
    try {
      let apps = []
      if (targetStatus === 'ALL') {
        const results = await Promise.all(
          ISSUED_STATUSES.map(status =>
            api.getApplications({ status, limit: 25 })
          )
        )
        const byId = new Map()
        results.forEach(res => {
          ;(res.applications || []).forEach(app => {
            if (app?._id) byId.set(app._id, app)
          })
        })
        apps = Array.from(byId.values()).sort((a, b) => {
          const ta = new Date(a.updatedAt || a.submittedAt || a.createdAt || 0).getTime()
          const tb = new Date(b.updatedAt || b.submittedAt || b.createdAt || 0).getTime()
          return tb - ta
        })
      } else {
        const res = await api.getApplications({ status: targetStatus, limit: 25 })
        apps = res.applications || []
      }
      if (reqId !== listRequestRef.current) return
      setIssuedApps(apps)
    } catch (err) {
      if (reqId !== listRequestRef.current) return
      setListError(err.message || 'Failed to load issued applications.')
    } finally {
      if (reqId === listRequestRef.current) setLoadingList(false)
    }
  }

  const handleCopy = async (value, key) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(prev => (prev === key ? '' : prev)), 1500)
    } catch {
      // ignore clipboard restrictions
    }
  }

  const handleLookup = async (e) => {
    e.preventDefault()
    if (!lookupId.trim()) return
    setLookupLoading(true)
    setLookupError('')
    setLookupResult(null)
    try {
      const data = await api.verifyIssuedDocument(lookupId.trim())
      setLookupResult(data)
    } catch (err) {
      setLookupError(err.message || 'No issued document found for that ID.')
    } finally {
      setLookupLoading(false)
    }
  }

  const handleClearLookup = () => {
    setLookupId('')
    setLookupResult(null)
    setLookupError('')
  }

  const openOtpModal = (app = null) => {
    const prefillId = app?.issuedDocument?._id || app?.issuedDocumentId || ''
    setOtpTarget(
      app
        ? {
            studentName: app.student?.name || 'Student',
            docName: app.document?.name || 'Document',
          }
        : null
    )
    setOtpDocId(prefillId)
    setOtpValue('')
    setOtpMsg('')
    setOtpTone('info')
    setShowOtpModal(true)
  }

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault()
    if (!otpDocId.trim()) {
      setOtpTone('error')
      setOtpMsg('Enter the Issued Document ID.')
      return
    }
    if (!/^\d{6}$/.test(otpValue.trim())) {
      setOtpTone('error')
      setOtpMsg('Enter a valid 6-digit OTP.')
      return
    }
    setOtpBusy(true)
    setOtpMsg('')
    try {
      await api.verifyCollectionOtp(otpDocId.trim(), otpValue.trim())
      setOtpTone('success')
      setOtpMsg('OTP verified! Document marked as COLLECTED.')
      setOtpValue('')
      fetchIssuedApplications(statusFilter)
    } catch (err) {
      setOtpTone('error')
      setOtpMsg(err.message || 'OTP verification failed.')
    } finally {
      setOtpBusy(false)
    }
  }

  return (
    <>
      {user && <OfficeHeader user={user} />}
      <main className="cd-page">
        <div className="cd-container">
          <button
            type="button"
            onClick={() => navigate('/office')}
            className="cd-back-btn"
          >
            ← Back to dashboard
          </button>

          <section className="cd-banner">
            <div className="cd-banner-content">
              <p className="cd-banner-eyebrow">Administration</p>
              <h1 className="cd-banner-title">Issued Documents</h1>
            </div>
            <span className="cd-banner-ring cd-banner-ring-lg" aria-hidden="true" />
            <span className="cd-banner-ring cd-banner-ring-sm" aria-hidden="true" />
          </section>

          <form onSubmit={handleLookup} className="cd-toolbar">
            <input
              type="text"
              placeholder="Lookup by Document Number or Verification ID..."
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              className="cd-input cd-search-input"
              aria-label="Lookup issued document"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="cd-select cd-filter-select"
              aria-label="Filter issued documents"
            >
              {STATUS_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <div className="cd-toolbar-actions">
              {(lookupId || lookupResult || lookupError) && (
                <button
                  type="button"
                  onClick={handleClearLookup}
                  className="cd-btn cd-btn-secondary"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                disabled={lookupLoading}
                className="cd-btn cd-btn-primary"
              >
                {lookupLoading ? 'Searching...' : 'Lookup'}
              </button>
              <button
                type="button"
                onClick={() => openOtpModal()}
                className="cd-btn cd-btn-primary"
              >
                Verify Pickup OTP
              </button>
            </div>
          </form>

          {lookupError && (
            <div className="cd-alert cd-alert-error" role="alert">
              <span>{lookupError}</span>
            </div>
          )}

          {lookupResult && (
            <section className="cd-lookup-card" aria-label="Verification result">
              <div className="cd-lookup-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span
                    className="cd-card-icon"
                    style={
                      lookupResult.isValid
                        ? { background: '#eaf7ef', borderColor: '#d1eedb', color: '#166534' }
                        : { background: '#fef2f2', borderColor: '#fecaca', color: '#b91c1c' }
                    }
                  >
                    {lookupResult.isValid ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                  </span>
                  <div>
                    <h2 className="cd-card-title">
                      <span>{lookupResult.certificate?.name || 'Issued Document'}</span>
                      <span className="cd-code-chip">{lookupResult.documentNumber}</span>
                    </h2>
                    <div className="cd-card-meta">
                      <span className="cd-id-inline">
                        Verification ID: {lookupResult.verificationId}
                        <button
                          type="button"
                          className="cd-copy-mini"
                          aria-label="Copy verification ID"
                          onClick={() => handleCopy(lookupResult.verificationId, 'verify')}
                        >
                          {copiedKey === 'verify' ? <Check size={12} /> : <Copy size={12} />}
                        </button>
                      </span>
                    </div>
                  </div>
                </div>
                <span
                  className={`cd-badge ${
                    lookupResult.isValid ? 'cd-badge-success' : 'cd-badge-danger'
                  }`}
                >
                  {lookupResult.status}
                </span>
              </div>

              <div className="cd-info-grid" style={{ marginBottom: lookupResult.fileUrl ? 14 : 0 }}>
                <div>
                  <p className="cd-info-label">Student</p>
                  <p className="cd-info-value">{lookupResult.student?.name || '—'}</p>
                </div>
                <div>
                  <p className="cd-info-label">PRN</p>
                  <p className="cd-info-value">{lookupResult.student?.prn || '—'}</p>
                </div>
                <div>
                  <p className="cd-info-label">Department</p>
                  <p className="cd-info-value">{lookupResult.student?.department || '—'}</p>
                </div>
                <div>
                  <p className="cd-info-label">Issued On</p>
                  <p className="cd-info-value">
                    {lookupResult.issuedAt
                      ? new Date(lookupResult.issuedAt).toLocaleDateString('en-IN')
                      : '—'}
                  </p>
                </div>
              </div>

              {lookupResult.fileUrl && (
                <a
                  href={lookupResult.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="cd-btn cd-btn-primary cd-btn-sm"
                >
                  <Download size={15} />
                  Open / Download PDF
                </a>
              )}
            </section>
          )}

          {listError && (
            <div className="cd-alert cd-alert-error" role="alert">
              <span>{listError}</span>
              <button
                type="button"
                onClick={() => fetchIssuedApplications(statusFilter)}
                className="cd-btn cd-btn-secondary cd-btn-sm"
              >
                Retry
              </button>
            </div>
          )}

          <div className="cd-list">
            {loadingList ? (
              <div className="cd-state-card" role="status">Loading issued documents...</div>
            ) : issuedApps.length === 0 ? (
              <div className="cd-state-card">
                {statusFilter === 'ALL'
                  ? 'No issued documents yet.'
                  : 'No documents in this status yet.'}
              </div>
            ) : (
              issuedApps.map(app => {
                const isHardCopy = isHardCopyApp(app)
                const docUrl = isHardCopy ? '' : getDocumentLink(app)
                const metaText = [app.document?.name || 'Document', getDeliveryLabel(app)]
                  .filter(Boolean)
                  .join(' · ')

                return (
                  <article key={app._id} className="cd-card">
                    <div className="cd-card-row">
                      <div className="cd-card-info">
                        <h2 className="cd-card-title">
                          {app.student?.name || 'Student'}
                        </h2>
                        <div className="cd-card-meta">
                          {metaText}
                        </div>
                      </div>

                      <div className="cd-card-actions">
                        {isHardCopy ? (
                          app.status === 'AWAITING_COLLECTION' ? (
                            <button
                              type="button"
                              onClick={() => openOtpModal(app)}
                              className="cd-btn cd-btn-primary cd-btn-sm"
                            >
                              Verify OTP
                            </button>
                          ) : app.status === 'COLLECTED' ? (
                            <span className="cd-badge cd-badge-success">Collected</span>
                          ) : (
                            <span className="cd-badge cd-badge-info">
                              {formatStatusLabel(app.status)}
                            </span>
                          )
                        ) : (
                          <a
                            href={docUrl || '#'}
                            target={docUrl ? '_blank' : undefined}
                            rel={docUrl ? 'noreferrer' : undefined}
                            aria-disabled={!docUrl}
                            onClick={docUrl ? undefined : (e) => e.preventDefault()}
                            className="cd-btn cd-btn-secondary cd-btn-sm"
                          >
                            View Details
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </div>
      </main>

      {/* Verify Pickup OTP Modal */}
      {showOtpModal && (
        <div className="cd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Verify Hard-Copy Pickup OTP">
          <div className="cd-modal cd-modal-sm">
            <div className="cd-modal-header">
              <div>
                <h2 className="cd-modal-title">Verify Pickup OTP</h2>
                <p className="cd-modal-subtitle">
                  {otpTarget
                    ? `${otpTarget.studentName} · ${otpTarget.docName}`
                    : "Enter the student's 6-digit counter OTP to mark collected"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOtpModal(false)}
                className="cd-icon-btn"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form id="verify-otp-form" onSubmit={handleVerifyOtpSubmit} className="cd-modal-body">
              {otpMsg && (
                <div
                  className={`cd-alert ${
                    otpTone === 'success'
                      ? 'cd-alert-success'
                      : otpTone === 'error'
                      ? 'cd-alert-error'
                      : 'cd-alert-info'
                  }`}
                  role="status"
                >
                  <span>{otpMsg}</span>
                </div>
              )}

              <div className="cd-section">
                <label className="cd-field-label">Issued Document ID *</label>
                <input
                  type="text"
                  required
                  placeholder="Paste IssuedDocument _id"
                  value={otpDocId}
                  onChange={(e) => setOtpDocId(e.target.value)}
                  className="cd-input"
                  style={{ width: '100%' }}
                />
              </div>

              <div className="cd-section">
                <label className="cd-field-label">6-Digit Student OTP *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  inputMode="numeric"
                  placeholder="e.g. 482913"
                  value={otpValue}
                  onChange={(e) => setOtpValue(e.target.value)}
                  className="cd-input"
                  style={{ width: '100%', letterSpacing: '0.2em', fontWeight: 700 }}
                />
              </div>
            </form>

            <div className="cd-modal-footer">
              <button
                type="button"
                onClick={() => setShowOtpModal(false)}
                className="cd-btn cd-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="verify-otp-form"
                disabled={otpBusy}
                className="cd-btn cd-btn-primary"
              >
                {otpBusy ? 'Verifying...' : 'Verify & Mark Collected'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}



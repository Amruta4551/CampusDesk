import { useEffect, useState } from 'react'
import { Check, Clock, Copy, Download, Eye, FileCheck2, KeyRound, X } from 'lucide-react'
import api from '../api'
import OfficeHeader from '../components/OfficeHeader'
import { useToast } from '../components/Toast'
import './student.css'

const isObjectId = value => /^[0-9a-f]{24}$/i.test(String(value || '').trim())

const UPPER_ACRONYMS = new Set(['HOD', 'PRN', 'VC', 'VP', 'CEO', 'IT', 'HR'])

const formatRoleLabel = value => {
  if (!value) return ''
  return String(value)
    .split(/[_\s]+/)
    .filter(Boolean)
    .map(word => {
      const upper = word.toUpperCase()
      if (UPPER_ACRONYMS.has(upper)) return upper
      return word[0].toUpperCase() + word.slice(1).toLowerCase()
    })
    .join(' ')
}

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

const formatDateTime = value => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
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
  String(mode || '').toUpperCase().includes('HARD') ? 'Hard Copy' : 'Soft Copy'

const getWorkingDaysLabel = doc => {
  const raw =
    doc?.processingDays ??
    doc?.estimatedDays ??
    doc?.workingDays ??
    doc?.turnaroundDays ??
    doc?.slaDays
  if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
    const days = Number(raw)
    return days === 1 ? '1 working day' : `${days} working days`
  }

  // Fallback until the backend stores/returns a working-days field
  const key = `${doc?.name || ''} ${doc?.code || ''}`.toLowerCase()
  if (key.includes('bonafide')) return `${api.TYPES?.Bonafide ?? 2} working days`
  if (key.includes('transcript')) return `${api.TYPES?.Transcript ?? 7} working days`
  if (key.includes('id card')) return `${api.TYPES?.['ID Card Reissue'] ?? 5} working days`
  if (key.includes('fee receipt')) return `${api.TYPES?.['Fee Receipt Copy'] ?? 1} working day`
  if (key.includes('no-dues') || key.includes('no dues')) {
    return `${api.TYPES?.['No-Dues'] ?? 3} working days`
  }
  return '4 working days'
}

const normaliseStatus = status =>
  String(status || 'PENDING').trim().toUpperCase().replace(/\s+/g, '_')

const formatStatusLabel = status =>
  String(status || 'PENDING')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, char => char.toUpperCase())

const formatFieldLabel = key =>
  String(key || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, char => char.toUpperCase())

const getStatusPillStyle = status => {
  const s = normaliseStatus(status)
  if (['APPROVED', 'ISSUED', 'COLLECTED', 'VALID', 'COMPLETED'].includes(s)) {
    return {
      backgroundColor: '#e8f7ee',
      color: '#166534',
      border: '1px solid rgba(22, 101, 52, 0.22)',
    }
  }
  if (['REJECTED', 'CANCELLED'].includes(s)) {
    return {
      backgroundColor: '#fef2f2',
      color: '#b91c1c',
      border: '1px solid rgba(185, 28, 28, 0.22)',
    }
  }
  if (['AWAITING_COLLECTION', 'IN_PROGRESS'].includes(s)) {
    return {
      backgroundColor: '#eff6ff',
      color: '#1d4ed8',
      border: '1px solid rgba(29, 78, 216, 0.22)',
    }
  }
  return {
    backgroundColor: '#fffbeb',
    color: '#92400e',
    border: '1px solid rgba(146, 64, 14, 0.22)',
  }
}

const getApplicationCategory = app => {
  const statusUpper = normaliseStatus(app?.status)
  if (['REJECTED', 'CANCELLED'].includes(statusUpper)) return 'rejected'
  if (['APPROVED', 'AWAITING_COLLECTION', 'ISSUED', 'VALID', 'COLLECTED'].includes(statusUpper)) {
    return 'accepted'
  }
  return 'pending'
}

function getProfilePreview(sourceKey, user) {
  if (!user || !sourceKey) return ''
  const map = {
    name: user.name,
    email: user.email,
    phone: user.phone,
    prn: user.prn,
    departmentId: isObjectId(user.branch) ? '' : user.branch,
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

function getLinkedAppId(doc) {
  const rawApp =
    doc?.application?._id ||
    doc?.application?.id ||
    doc?.application ||
    doc?.applicationId ||
    doc?.applicationRef
  return rawApp && typeof rawApp !== 'object' ? String(rawApp) : ''
}

function buildIssuedLookup(issuedList) {
  const lookup = {}
  ;(issuedList || []).forEach(doc => {
    const appId = getLinkedAppId(doc)
    if (appId) lookup[appId] = doc
  })
  return lookup
}

function renderFormValue(val) {
  if (val === null || val === undefined || val === '') return '—'
  if (typeof val === 'boolean') return val ? 'Yes' : 'No'
  if (typeof val === 'string' && /^https?:\/\//i.test(val.trim())) {
    return (
      <a
        href={val.trim()}
        target="_blank"
        rel="noopener noreferrer"
        className="underline font-semibold"
      >
        Open File
      </a>
    )
  }
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val)
}

function buildStudentProgressSteps(app) {
  const status = normaliseStatus(app?.status)
  const deliveryMode = app?.deliveryMode || app?.document?.deliveryMode || 'SOFT_COPY'
  const isHardCopy = String(deliveryMode).toUpperCase().includes('HARD')
  const rawTasks = Array.isArray(app?.tasks) ? app.tasks : []
  const tasks = [...rawTasks].sort(
    (a, b) =>
      (a?.stageNumber ?? a?.stageOrder ?? a?.order ?? 0) -
      (b?.stageNumber ?? b?.stageOrder ?? b?.order ?? 0)
  )

  // 0-stage direct-apply documents
  if (tasks.length === 0) {
    if (status === 'COLLECTED') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'col', label: 'Collected', subLabel: 'Done', state: 'done', tooltip: 'Document collected' },
      ]
    }
    if (status === 'ISSUED' && !isHardCopy) {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'iss', label: 'Issued', subLabel: 'Done', state: 'done', tooltip: 'Soft copy PDF issued' },
      ]
    }
    if (status === 'AWAITING_COLLECTION' || (status === 'ISSUED' && isHardCopy)) {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'pic', label: 'Counter', subLabel: 'Ready', state: 'info', tooltip: 'Ready for counter pickup' },
      ]
    }
    if (status === 'APPROVED') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'iss', label: 'Issuance', subLabel: 'Pending', state: 'active', tooltip: 'Ready to be issued' },
      ]
    }
    if (status === 'REJECTED') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'rej', label: 'Rejected', subLabel: 'Closed', state: 'rejected', tooltip: 'Application rejected' },
      ]
    }
    if (status === 'CANCELLED') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'muted-done', tooltip: 'Application submitted' },
        { key: 'can', label: 'Cancelled', subLabel: 'Closed', state: 'cancelled', tooltip: 'Application cancelled' },
      ]
    }
    return [
      { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
      { key: 'dir', label: 'Direct', subLabel: 'No workflow', state: 'active', tooltip: 'No approval stages required' },
    ]
  }

  let foundActive = false
  const steps = tasks.map((task, idx) => {
    const stageNum = task?.stageNumber ?? task?.stageOrder ?? task?.order ?? idx + 1
    const rawRole = task?.designation || task?.role || task?.approverRole || task?.requiredRole || ''
    const roleLabel = formatRoleLabel(rawRole)
    const stageLabel = task?.stageName || task?.name || roleLabel || `Stage ${stageNum}`
    const approver = getApproverName(task)
    const tStatus = normaliseStatus(task?.status)

    if (['APPROVED', 'COMPLETED'].includes(tStatus)) {
      return {
        key: task._id || `stage-${stageNum}`,
        number: stageNum,
        label: stageLabel,
        subLabel: approver || 'Approved',
        state: status === 'CANCELLED' ? 'muted-done' : 'done',
        tooltip: `${stageLabel} — Approved${approver ? ` by ${approver}` : ''}`,
      }
    }

    if (tStatus === 'REJECTED') {
      return {
        key: task._id || `stage-${stageNum}`,
        number: stageNum,
        label: stageLabel,
        subLabel: 'Rejected',
        state: 'rejected',
        tooltip: `${stageLabel} — Rejected${approver ? ` by ${approver}` : ''}${task?.remarks ? `: ${task.remarks}` : ''}`,
      }
    }

    if (
      status !== 'CANCELLED' &&
      status !== 'REJECTED' &&
      !foundActive &&
      ['PENDING', 'IN_PROGRESS', 'ACTIVE', 'OPEN'].includes(tStatus)
    ) {
      foundActive = true
      return {
        key: task._id || `stage-${stageNum}`,
        number: stageNum,
        label: stageLabel,
        subLabel: 'In review',
        state: 'active',
        tooltip: `${stageLabel} — Currently under review`,
      }
    }

    return {
      key: task._id || `stage-${stageNum}`,
      number: stageNum,
      label: stageLabel,
      subLabel: status === 'CANCELLED' || status === 'REJECTED' ? '—' : 'Pending',
      state: 'upcoming',
      tooltip: `${stageLabel} — ${status === 'CANCELLED' || status === 'REJECTED' ? 'Not reached' : 'Pending'}`,
    }
  })

  if (status === 'COLLECTED') {
    steps.push({ key: 'outcome', label: 'Collected', subLabel: 'Done', state: 'done', tooltip: 'Document collected' })
  } else if (status === 'ISSUED' && !isHardCopy) {
    steps.push({ key: 'outcome', label: 'Issued', subLabel: 'Done', state: 'done', tooltip: 'Soft copy PDF issued' })
  } else if (status === 'AWAITING_COLLECTION' || (status === 'ISSUED' && isHardCopy)) {
    steps.push({ key: 'outcome', label: 'Counter', subLabel: 'Pickup', state: 'info', tooltip: 'Ready for pickup — generate OTP' })
  } else if (status === 'APPROVED') {
    steps.push({ key: 'outcome', label: 'Issuance', subLabel: 'Next', state: 'active', tooltip: 'All approvals done — awaiting issuance' })
  } else if (status === 'CANCELLED') {
    steps.push({ key: 'outcome', label: 'Cancelled', subLabel: 'Closed', state: 'cancelled', tooltip: 'Application cancelled' })
  }

  return steps
}

const getStepCircleStyle = state => {
  switch (state) {
    case 'done':
      return { backgroundColor: '#1f7a4c', border: '2px solid #1f7a4c', color: '#ffffff' }
    case 'muted-done':
      return { backgroundColor: '#8d8078', border: '2px solid #8d8078', color: '#ffffff' }
    case 'active':
      return { backgroundColor: '#fffbeb', border: '2.5px solid #d97706', color: '#b45309' }
    case 'info':
      return { backgroundColor: '#eff6ff', border: '2.5px solid #2563eb', color: '#1d4ed8' }
    case 'rejected':
      return { backgroundColor: '#dc2626', border: '2px solid #dc2626', color: '#ffffff' }
    case 'cancelled':
      return { backgroundColor: '#e5ddd5', border: '2px solid #9c8f87', color: '#6b5c53' }
    default:
      return { backgroundColor: '#f7f2ec', border: '2px solid #d5c8bb', color: '#8a7a70' }
  }
}

const getStepLabelColor = state => {
  switch (state) {
    case 'done':
      return '#166534'
    case 'active':
      return '#92400e'
    case 'info':
      return '#1d4ed8'
    case 'rejected':
      return '#b91c1c'
    case 'cancelled':
    case 'muted-done':
      return '#6b5c53'
    default:
      return '#7a6a61'
  }
}

const getConnectorColor = prevState => {
  if (prevState === 'done') return '#1f7a4c'
  if (prevState === 'muted-done') return '#a39790'
  return '#ddd3c8'
}

const tabBtnStyle = {
  padding: '9px 18px',
  minHeight: 'unset',
  height: 'auto',
  minWidth: '172px',
  justifyContent: 'center',
  whiteSpace: 'nowrap',
  fontSize: '13.5px',
  fontWeight: 600,
  display: 'inline-flex',
  alignItems: 'center',
}

const compactBtnStyle = {
  padding: '7px 13px',
  minHeight: 'unset',
  height: 'auto',
  width: 'auto',
  whiteSpace: 'nowrap',
  fontSize: '13px',
  fontWeight: 600,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
}

const compactCopyBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  padding: '4px 9px',
  fontSize: '11.5px',
  fontWeight: 600,
  lineHeight: 1.3,
  borderRadius: '6px',
  border: '1px solid rgba(74, 46, 22, 0.2)',
  backgroundColor: '#ffffff',
  color: '#4a2e16',
  cursor: 'pointer',
  flexShrink: 0,
}

const filterPillStyle = active => ({
  padding: '7px 16px',
  minWidth: '148px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: '999px',
  fontSize: '12.5px',
  fontWeight: 600,
  lineHeight: 1.2,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  border: active ? '1px solid #4a2e16' : '1px solid rgba(74, 46, 22, 0.2)',
  backgroundColor: active ? '#4a2e16' : '#ffffff',
  color: active ? '#ffffff' : '#4a2e16',
})

const modalSectionCardStyle = {
  border: '1px solid rgba(74, 46, 22, 0.14)',
  borderRadius: '12px',
  overflow: 'hidden',
  backgroundColor: '#ffffff',
  flexShrink: 0,
}

const modalSectionHeaderStyle = {
  padding: '9px 14px',
  backgroundColor: '#faf7f3',
  borderBottom: '1px solid rgba(74, 46, 22, 0.1)',
  margin: 0,
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: '#7a6354',
}

function ProgressStepper({ steps }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', width: '100%' }}>
      {steps.map((step, idx) => {
        const prevState = idx > 0 ? steps[idx - 1].state : ''
        const leftColor = idx === 0 ? 'transparent' : getConnectorColor(prevState)
        const rightColor =
          idx === steps.length - 1 ? 'transparent' : getConnectorColor(step.state)

        return (
          <div
            key={step.key}
            title={step.tooltip}
            style={{
              flex: 1,
              minWidth: '76px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
              <div style={{ flex: 1, height: '2.5px', backgroundColor: leftColor }} />
              <div
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '999px',
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  lineHeight: 1,
                  ...getStepCircleStyle(step.state),
                }}
              >
                {step.state === 'done' || step.state === 'muted-done' ? (
                  <Check size={12} strokeWidth={3} aria-hidden="true" />
                ) : step.state === 'rejected' || step.state === 'cancelled' ? (
                  <X size={12} strokeWidth={3} aria-hidden="true" />
                ) : step.state === 'active' || step.state === 'info' ? (
                  <div
                    style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '999px',
                      backgroundColor: step.state === 'info' ? '#2563eb' : '#d97706',
                    }}
                  />
                ) : (
                  step.number ?? ''
                )}
              </div>
              <div style={{ flex: 1, height: '2.5px', backgroundColor: rightColor }} />
            </div>

            <span
              style={{
                marginTop: '6px',
                fontSize: '11.5px',
                fontWeight: 600,
                lineHeight: 1.2,
                color: getStepLabelColor(step.state),
                textAlign: 'center',
                maxWidth: '96px',
                wordBreak: 'break-word',
              }}
            >
              {step.label}
            </span>
            {step.subLabel && (
              <span
                style={{
                  marginTop: '2px',
                  fontSize: '10px',
                  fontWeight: 500,
                  lineHeight: 1.15,
                  color: '#8a7a70',
                  textAlign: 'center',
                  maxWidth: '96px',
                  wordBreak: 'break-word',
                }}
              >
                {step.subLabel}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

function PortalModal({
  title,
  subtitle,
  maxWidth = 540,
  zIndex = 1000,
  onClose,
  closeDisabled = false,
  children,
  footer,
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={e => {
        if (e.target === e.currentTarget && !closeDisabled) onClose()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        backgroundColor: 'rgba(30, 18, 10, 0.45)',
        backdropFilter: 'blur(2px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth,
          maxHeight: '90vh',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid rgba(74, 46, 22, 0.16)',
          boxShadow: '0 20px 50px rgba(30, 18, 10, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '16px 20px',
            borderBottom: '1px solid rgba(74, 46, 22, 0.12)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'grid', gap: '4px', minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#2c1d12' }}>
              {title}
            </h2>
            {subtitle && (
              <div style={{ fontSize: '12.5px', color: '#6f5a4f' }}>{subtitle}</div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            aria-label="Close modal"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: '1px solid rgba(74, 46, 22, 0.16)',
              backgroundColor: '#faf7f3',
              color: '#4a2e16',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: closeDisabled ? 'not-allowed' : 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            padding: '18px 20px',
            flex: '1 1 auto',
            minHeight: 0,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {children}
        </div>

        {footer && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              padding: '14px 20px',
              borderTop: '1px solid rgba(74, 46, 22, 0.12)',
              backgroundColor: '#faf7f3',
              flexShrink: 0,
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

export default function StudentPortal({ user }) {
  const { showSuccess, showError, showWarning } = useToast()

  // 'apply' | 'applications' | 'issued'
  const [tab, setTab] = useState('apply')
  // sub-filter inside 'applications' tab: 'all' | 'pending' | 'accepted' | 'rejected'
  const [appFilter, setAppFilter] = useState('all')
  // sub-filter inside 'issued' tab: 'all' | 'soft' | 'pickup' | 'collected'
  const [issuedFilter, setIssuedFilter] = useState('all')

  const [documents, setDocuments] = useState([])
  const [applications, setApplications] = useState([])
  const [issuedList, setIssuedList] = useState([])
  const [issuedByAppId, setIssuedByAppId] = useState({})
  const [appsLoaded, setAppsLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [actionErrors, setActionErrors] = useState({})

  // View Application modal
  const [selectedAppId, setSelectedAppId] = useState('')

  // Dynamic Apply Form modal
  const [formDoc, setFormDoc] = useState(null)
  const [formLoading, setFormLoading] = useState(false)
  const [formValues, setFormValues] = useState({})
  const [files, setFiles] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Cancel confirmation modal
  const [cancelTarget, setCancelTarget] = useState(null)

  // Pickup OTP display modal (backend-generated only)
  const [otpInfo, setOtpInfo] = useState(null)

  function clearActionError(key) {
    setActionErrors(prev => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function getIssuedDoc(app, lookupMap = issuedByAppId) {
    const fromApp =
      app?.issuedDocument && typeof app.issuedDocument === 'object'
        ? app.issuedDocument
        : null
    const fromList = lookupMap[String(app?._id || app?.id)] || null
    if (!fromApp) return fromList
    if (!fromList) return fromApp
    return {
      ...fromList,
      ...fromApp,
      _id: fromApp._id || fromApp.id || fromList._id || fromList.id || '',
      documentNumber:
        fromApp.documentNumber ||
        fromApp.docNumber ||
        fromList.documentNumber ||
        fromList.docNumber ||
        '',
      fileUrl: fromApp.fileUrl || fromList.fileUrl || '',
    }
  }

  function getIssuedDocId(app, issuedDoc) {
    return (
      issuedDoc?._id ||
      issuedDoc?.id ||
      app?.issuedDocumentId ||
      app?.issuedDocId ||
      (typeof app?.issuedDocument === 'string' ? app.issuedDocument : '') ||
      ''
    )
  }

  function getDocumentNumber(app, issuedDoc) {
    return (
      issuedDoc?.documentNumber ||
      issuedDoc?.docNumber ||
      app?.documentNumber ||
      app?.docNumber ||
      ''
    )
  }

  function getEntryBusyKey(app, issuedDoc) {
    return String(
      app?._id ||
        issuedDoc?._id ||
        issuedDoc?.id ||
        getDocumentNumber(app, issuedDoc) ||
        ''
    )
  }

  async function copyText(label, value) {
    if (!value) return
    try {
      await navigator.clipboard.writeText(String(value))
      showSuccess(`${label} copied.`)
    } catch {
      showWarning(`Could not copy automatically. Select the ${label} and copy it manually.`)
    }
  }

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
    setActionErrors({})
    try {
      const [appsRes, issuedRes] = await Promise.all([
        api.getMyApplications({ page: 1, limit: 50 }),
        api.getMyIssuedDocuments().catch(() => []),
      ])
      const safeIssued = Array.isArray(issuedRes) ? issuedRes : []
      setApplications(appsRes.applications || [])
      setIssuedList(safeIssued)
      setIssuedByAppId(buildIssuedLookup(safeIssued))
      setAppsLoaded(true)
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

  // Close topmost modal on Escape
  useEffect(() => {
    const onKeyDown = e => {
      if (e.key !== 'Escape') return
      if (otpInfo) {
        setOtpInfo(null)
      } else if (cancelTarget && !busyId) {
        setCancelTarget(null)
      } else if (selectedAppId && !busyId) {
        setSelectedAppId('')
      } else if (formDoc && !submitting) {
        setFormDoc(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [otpInfo, cancelTarget, selectedAppId, formDoc, busyId, submitting])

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
      setAppFilter('pending')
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
      setSelectedAppId('')
      await loadMyApplications()
    } catch (err) {
      showError(err.message || 'Could not cancel application.')
    } finally {
      setBusyId('')
    }
  }

  async function handleGenerateOtp(app, issuedDoc) {
    const appId = String(app?._id || '')
    const busyKey = getEntryBusyKey(app, issuedDoc)
    clearActionError(busyKey)
    setBusyId(busyKey)

    try {
      let resolvedDoc = issuedDoc
      let issuedId = getIssuedDocId(app, resolvedDoc)

      if (!issuedId) {
        const freshList = await api.getMyIssuedDocuments().catch(() => [])
        if (freshList.length > 0) {
          const freshLookup = buildIssuedLookup(freshList)
          setIssuedList(freshList)
          setIssuedByAppId(freshLookup)
          if (app) {
            resolvedDoc = getIssuedDoc(app, freshLookup)
          }
          issuedId = getIssuedDocId(app, resolvedDoc)
        }
      }

      const docNumber = getDocumentNumber(app, resolvedDoc)
      const otpIdentifier = issuedId || docNumber || appId

      if (!otpIdentifier) {
        throw new Error('Could not find an identifier to request the pickup OTP.')
      }

      const res = await api.generateCollectionOtp(otpIdentifier)
      const otp = res?.otp || res?.code || ''
      if (!otp) {
        throw new Error('The backend did not return a pickup OTP. Please try again.')
      }

      setOtpInfo({
        docName:
          app?.document?.name ||
          resolvedDoc?.document?.name ||
          resolvedDoc?.documentName ||
          resolvedDoc?.name ||
          'Certificate',
        documentNumber: res?.documentNumber || res?.docNumber || docNumber || '',
        applicationId: appId,
        issuedId:
          issuedId ||
          res?.issuedDocumentId ||
          res?.issuedDocument?._id ||
          res?.issuedDocument?.id ||
          '',
        otp: String(otp),
        expiresAt: res?.expiresAt || res?.validUntil || '',
      })
      showSuccess('Pickup OTP generated.')
    } catch (err) {
      const msg = err.message || 'Could not generate OTP from the backend.'
      setActionErrors(prev => ({ ...prev, [busyKey]: msg }))
      showError(msg)
    } finally {
      setBusyId('')
    }
  }

  async function handleDownloadCertificate(app, issuedDoc) {
    const appId = String(app?._id || '')
    const busyKey = getEntryBusyKey(app, issuedDoc)
    clearActionError(busyKey)
    setBusyId(busyKey)

    try {
      let resolvedDoc = issuedDoc
      let issuedId = getIssuedDocId(app, resolvedDoc)
      let directUrl = resolvedDoc?.fileUrl || app?.fileUrl || ''

      if (!issuedId && !directUrl) {
        const freshList = await api.getMyIssuedDocuments().catch(() => [])
        if (freshList.length > 0) {
          const freshLookup = buildIssuedLookup(freshList)
          setIssuedList(freshList)
          setIssuedByAppId(freshLookup)
          if (app) {
            resolvedDoc = getIssuedDoc(app, freshLookup)
          }
          issuedId = getIssuedDocId(app, resolvedDoc)
          directUrl = resolvedDoc?.fileUrl || app?.fileUrl || ''
        }
      }

      if (!issuedId && directUrl) {
        window.open(directUrl, '_blank', 'noopener,noreferrer')
        return
      }

      const docNumber = getDocumentNumber(app, resolvedDoc)
      const downloadId = issuedId || docNumber || appId
      if (!downloadId) {
        throw new Error('No issued document ID or document number is available for download.')
      }

      const baseName =
        docNumber ||
        app?.document?.name ||
        resolvedDoc?.document?.name ||
        resolvedDoc?.documentName ||
        'certificate'
      const safeName =
        String(baseName)
          .trim()
          .replace(/[^a-z0-9-_]+/gi, '_')
          .replace(/^_+|_+$/g, '') || 'certificate'

      await api.downloadIssuedDocument(downloadId, `${safeName}.pdf`)
      showSuccess('Opening / downloading certificate PDF.')
    } catch (err) {
      const msg = err.message || 'Could not download certificate.'
      setActionErrors(prev => ({ ...prev, [busyKey]: msg }))
      showError(msg)
    } finally {
      setBusyId('')
    }
  }

  function canCancel(app) {
    if (normaliseStatus(app?.status) !== 'PENDING') return false
    const tasks = Array.isArray(app?.tasks) ? app.tasks : []
    return !tasks.some(t => ['APPROVED', 'REJECTED'].includes(normaliseStatus(t?.status)))
  }

  const branchLabel = user?.branch && !isObjectId(user.branch) ? user.branch : ''

  // My Applications sub-option buckets
  const pendingApps = applications.filter(app => getApplicationCategory(app) === 'pending')
  const acceptedApps = applications.filter(app => getApplicationCategory(app) === 'accepted')
  const rejectedApps = applications.filter(app => getApplicationCategory(app) === 'rejected')
  const displayedApps =
    appFilter === 'pending'
      ? pendingApps
      : appFilter === 'accepted'
      ? acceptedApps
      : appFilter === 'rejected'
      ? rejectedApps
      : applications

  // Build Issued Documents entries from applications + any standalone records from /api/issuance/my
  const seenAppIds = new Set()
  const seenIssuedIds = new Set()
  const issuedEntries = []

  applications.forEach(app => {
    const statusUpper = normaliseStatus(app?.status)
    if (['REJECTED', 'CANCELLED'].includes(statusUpper)) return
    const issuedDoc = getIssuedDoc(app)
    const issuedId = getIssuedDocId(app, issuedDoc)
    const docNumber = getDocumentNumber(app, issuedDoc)
    const isIssuedStatus = ['AWAITING_COLLECTION', 'ISSUED', 'VALID', 'COLLECTED'].includes(
      statusUpper
    )
    if (!isIssuedStatus && !issuedId && !docNumber) return

    const deliveryMode =
      app?.deliveryMode ||
      issuedDoc?.deliveryMode ||
      app?.document?.deliveryMode ||
      'SOFT_COPY'
    const isHardCopy = String(deliveryMode).toUpperCase().includes('HARD')

    if (app?._id) seenAppIds.add(String(app._id))
    if (issuedId) seenIssuedIds.add(String(issuedId))

    issuedEntries.push({
      key: String(app?._id || issuedId || docNumber),
      busyKey: getEntryBusyKey(app, issuedDoc),
      app,
      issuedDoc,
      docName: app?.document?.name || issuedDoc?.document?.name || 'Certificate',
      deliveryMode,
      isHardCopy,
      status: statusUpper,
      docNumber,
      issuedId,
      directUrl: issuedDoc?.fileUrl || app?.fileUrl || '',
      issuedAt:
        issuedDoc?.issuedAt || issuedDoc?.createdAt || app?.updatedAt || app?.createdAt || '',
    })
  })

  issuedList.forEach(doc => {
    const linkedAppId = getLinkedAppId(doc)
    const issuedId = String(doc?._id || doc?.id || '')
    if ((linkedAppId && seenAppIds.has(linkedAppId)) || (issuedId && seenIssuedIds.has(issuedId))) {
      return
    }
    const statusUpper = normaliseStatus(doc?.status || 'ISSUED')
    const deliveryMode = doc?.deliveryMode || doc?.document?.deliveryMode || 'SOFT_COPY'
    const isHardCopy = String(deliveryMode).toUpperCase().includes('HARD')
    const docNumber = doc?.documentNumber || doc?.docNumber || ''

    issuedEntries.push({
      key: issuedId || docNumber || `${doc?.documentName || 'issued'}-${issuedEntries.length}`,
      busyKey: getEntryBusyKey(null, doc),
      app: null,
      issuedDoc: doc,
      docName: doc?.document?.name || doc?.documentName || doc?.name || 'Certificate',
      deliveryMode,
      isHardCopy,
      status: statusUpper,
      docNumber,
      issuedId,
      directUrl: doc?.fileUrl || '',
      issuedAt: doc?.issuedAt || doc?.createdAt || doc?.updatedAt || '',
    })
  })

  issuedEntries.sort((a, b) => {
    const ta = a.issuedAt ? new Date(a.issuedAt).getTime() : 0
    const tb = b.issuedAt ? new Date(b.issuedAt).getTime() : 0
    return tb - ta
  })

  const softIssuedEntries = issuedEntries.filter(entry => !entry.isHardCopy)
  const pickupIssuedEntries = issuedEntries.filter(
    entry => entry.isHardCopy && ['AWAITING_COLLECTION', 'ISSUED'].includes(entry.status)
  )
  const collectedIssuedEntries = issuedEntries.filter(entry => entry.status === 'COLLECTED')

  const displayedIssued =
    issuedFilter === 'soft'
      ? softIssuedEntries
      : issuedFilter === 'pickup'
      ? pickupIssuedEntries
      : issuedFilter === 'collected'
      ? collectedIssuedEntries
      : issuedEntries

  const selectedApp = selectedAppId
    ? applications.find(app => String(app._id) === String(selectedAppId)) || null
    : null
  const selectedIssuedDoc = selectedApp ? getIssuedDoc(selectedApp) : null
  const selectedIssuedId = selectedApp ? getIssuedDocId(selectedApp, selectedIssuedDoc) : ''
  const selectedDocNumber = selectedApp ? getDocumentNumber(selectedApp, selectedIssuedDoc) : ''
  const selectedStatus = selectedApp ? normaliseStatus(selectedApp.status) : ''
  const selectedDeliveryMode =
    selectedApp?.deliveryMode || selectedApp?.document?.deliveryMode || 'SOFT_COPY'
  const selectedIsHardCopy = String(selectedDeliveryMode).toUpperCase().includes('HARD')
  const selectedDirectUrl = selectedIssuedDoc?.fileUrl || selectedApp?.fileUrl || ''
  const selectedShowOtp =
    Boolean(selectedApp) &&
    selectedIsHardCopy &&
    ['AWAITING_COLLECTION', 'ISSUED'].includes(selectedStatus)
  const selectedShowDownload =
    Boolean(selectedApp) &&
    !selectedIsHardCopy &&
    (['ISSUED', 'COLLECTED', 'VALID'].includes(selectedStatus) ||
      (Boolean(selectedIssuedId || selectedDirectUrl) &&
        !['REJECTED', 'CANCELLED'].includes(selectedStatus)))
  const selectedFormEntries =
    selectedApp?.formData && typeof selectedApp.formData === 'object'
      ? Object.entries(selectedApp.formData)
      : []
  const selectedBusyKey = selectedApp ? getEntryBusyKey(selectedApp, selectedIssuedDoc) : ''
  const selectedError = selectedBusyKey ? actionErrors[selectedBusyKey] || '' : ''
  const selectedIsBusy = Boolean(selectedBusyKey && busyId === selectedBusyKey)

  const selectedSummaryItems = selectedApp
    ? [
        { label: 'Applicant', value: user?.name || selectedApp.student?.name || '—' },
        { label: 'PRN', value: user?.prn || selectedApp.student?.prn || '—' },
        branchLabel ? { label: 'Department', value: branchLabel } : null,
        { label: 'Delivery Mode', value: formatDeliveryMode(selectedDeliveryMode) },
        { label: 'Expected Time', value: getWorkingDaysLabel(selectedApp.document) },
        { label: 'Submitted On', value: formatDateTime(selectedApp.createdAt) },
        selectedApp.updatedAt
          ? { label: 'Last Updated', value: formatDateTime(selectedApp.updatedAt) }
          : null,
      ].filter(Boolean)
    : []

  return (
    <div className="min-h-screen">
      <OfficeHeader user={user} />

      <main className="max-w-5xl mx-auto px-4 py-6 grid gap-5">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold">Student Dashboard</h1>
          <p className="text-sm opacity-75">
            {user?.name || 'Student'}
            {user?.prn ? ` • ${user.prn}` : ''}
            {branchLabel ? ` • ${branchLabel}` : ''}
          </p>
        </div>

        <section className="card office-department-panel flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={tab === 'apply' ? 'btn p' : 'btn'}
              style={tabBtnStyle}
              onClick={() => setTab('apply')}
            >
              Available Certificates
            </button>
            <button
              type="button"
              className={tab === 'applications' ? 'btn p' : 'btn'}
              style={tabBtnStyle}
              onClick={() => setTab('applications')}
            >
              My Applications{appsLoaded ? ` (${applications.length})` : ''}
            </button>
            <button
              type="button"
              className={tab === 'issued' ? 'btn p' : 'btn'}
              style={tabBtnStyle}
              onClick={() => setTab('issued')}
            >
              Issued Documents{appsLoaded ? ` (${issuedEntries.length})` : ''}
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

        {tab === 'applications' && !loading && (
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter applications">
            {[
              { key: 'all', label: `All (${applications.length})` },
              { key: 'pending', label: `Pending (${pendingApps.length})` },
              { key: 'accepted', label: `Accepted (${acceptedApps.length})` },
              { key: 'rejected', label: `Rejected (${rejectedApps.length})` },
            ].map(pill => (
              <button
                key={pill.key}
                type="button"
                role="tab"
                aria-selected={appFilter === pill.key}
                onClick={() => setAppFilter(pill.key)}
                style={filterPillStyle(appFilter === pill.key)}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}

        {tab === 'issued' && !loading && (
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter issued documents">
            {[
              { key: 'all', label: `All (${issuedEntries.length})` },
              { key: 'soft', label: `Soft Copy (${softIssuedEntries.length})` },
              { key: 'pickup', label: `Ready for Pickup (${pickupIssuedEntries.length})` },
              { key: 'collected', label: `Collected (${collectedIssuedEntries.length})` },
            ].map(pill => (
              <button
                key={pill.key}
                type="button"
                role="tab"
                aria-selected={issuedFilter === pill.key}
                onClick={() => setIssuedFilter(pill.key)}
                style={filterPillStyle(issuedFilter === pill.key)}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <p role="alert" className="font-semibold text-(--red)">
            {error}
          </p>
        )}

        {loading ? (
          <section className="card">
            <p className="text-sm opacity-75">Loading…</p>
          </section>
        ) : tab === 'apply' ? (
          documents.length === 0 ? (
            <section className="card">
              <p className="text-sm opacity-75">No certificates are available right now.</p>
            </section>
          ) : (
            <section
              className="grid gap-4"
              aria-label="Available certificates"
            >
              {documents.map(doc => (
                <article
                  key={doc._id}
                  className="card"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    flexWrap: 'wrap',
                    padding: '18px 22px',
                  }}
                >
                  <div style={{ flex: '1 1 260px', minWidth: 0, display: 'grid', gap: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700, color: '#2c1d12' }}>
                        {doc.name}
                      </h2>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          backgroundColor: '#f5efe8',
                          color: '#6b5344',
                          border: '1px solid rgba(74, 46, 22, 0.14)',
                        }}
                      >
                        {formatDeliveryMode(doc.deliveryMode)}
                      </span>
                    </div>
                    {doc.description && (
                      <p style={{ margin: 0, fontSize: '13px', color: '#6f5a4f', lineHeight: 1.4 }}>
                        {doc.description}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: '#5c4637',
                        backgroundColor: '#faf6f1',
                        border: '1px solid rgba(74, 46, 22, 0.14)',
                        padding: '5px 11px',
                        borderRadius: '999px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Clock size={14} aria-hidden="true" />
                      {getWorkingDaysLabel(doc)}
                    </span>

                    <button
                      type="button"
                      className="btn p"
                      onClick={() => openApplyForm(doc)}
                      style={{ ...compactBtnStyle, padding: '8px 20px', fontSize: '13.5px' }}
                    >
                      Apply
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )
        ) : tab === 'issued' ? (
          displayedIssued.length === 0 ? (
            <section className="card">
              <p className="text-sm opacity-75" style={{ margin: 0 }}>
                {issuedFilter === 'soft'
                  ? 'No soft-copy documents have been issued yet.'
                  : issuedFilter === 'pickup'
                  ? 'No hard-copy documents are awaiting pickup right now.'
                  : issuedFilter === 'collected'
                  ? 'No collected documents yet.'
                  : 'No issued documents yet.'}
              </p>
            </section>
          ) : (
            <section
              className="grid gap-4"
              aria-label="Issued documents"
            >
              {displayedIssued.map(entry => {
                const isBusy = Boolean(entry.busyKey && busyId === entry.busyKey)
                const cardError = entry.busyKey ? actionErrors[entry.busyKey] || '' : ''
                const showOtpBtn =
                  entry.isHardCopy && ['AWAITING_COLLECTION', 'ISSUED'].includes(entry.status)
                const showDownloadBtn =
                  !entry.isHardCopy &&
                  (['ISSUED', 'COLLECTED', 'VALID'].includes(entry.status) ||
                    Boolean(entry.issuedId || entry.directUrl))

                return (
                  <article
                    key={entry.key}
                    className="card"
                    style={{
                      padding: '18px 22px',
                      display: 'grid',
                      gap: cardError ? '10px' : 0,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '16px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div
                        style={{
                          flex: '1 1 260px',
                          minWidth: 0,
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px',
                        }}
                      >
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '10px',
                            backgroundColor: '#f5efe8',
                            border: '1px solid rgba(74, 46, 22, 0.14)',
                            color: '#4a2e16',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            marginTop: '2px',
                          }}
                        >
                          <FileCheck2 size={18} aria-hidden="true" />
                        </div>

                        <div style={{ display: 'grid', gap: '5px', minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700, color: '#2c1d12' }}>
                              {entry.docName}
                            </h2>
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                padding: '2px 9px',
                                borderRadius: '999px',
                                whiteSpace: 'nowrap',
                                ...getStatusPillStyle(entry.status),
                              }}
                            >
                              {formatStatusLabel(entry.status)}
                            </span>
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                backgroundColor: '#f5efe8',
                                color: '#6b5344',
                                border: '1px solid rgba(74, 46, 22, 0.14)',
                              }}
                            >
                              {formatDeliveryMode(entry.deliveryMode)}
                            </span>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '8px 12px',
                              fontSize: '12.5px',
                              color: '#6f5a4f',
                            }}
                          >
                            {entry.docNumber && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                }}
                              >
                                <span>
                                  Doc No:{' '}
                                  <strong style={{ fontFamily: 'monospace', color: '#2c1d12' }}>
                                    {entry.docNumber}
                                  </strong>
                                </span>
                                <button
                                  type="button"
                                  style={compactCopyBtnStyle}
                                  onClick={() => copyText('Document Number', entry.docNumber)}
                                >
                                  <Copy size={11} aria-hidden="true" />
                                  Copy
                                </button>
                              </span>
                            )}
                            {entry.issuedAt && <span>Issued {formatDate(entry.issuedAt)}</span>}
                          </div>
                        </div>
                      </div>

                      {(showOtpBtn || showDownloadBtn) && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap',
                            flexShrink: 0,
                          }}
                        >
                          {showOtpBtn && (
                            <button
                              type="button"
                              className="btn p"
                              onClick={() => handleGenerateOtp(entry.app, entry.issuedDoc)}
                              disabled={isBusy}
                              style={compactBtnStyle}
                            >
                              <KeyRound size={14} aria-hidden="true" />
                              {isBusy ? 'Generating…' : 'Get OTP'}
                            </button>
                          )}

                          {showDownloadBtn && (
                            <button
                              type="button"
                              className="btn p"
                              onClick={() => handleDownloadCertificate(entry.app, entry.issuedDoc)}
                              disabled={isBusy}
                              style={compactBtnStyle}
                            >
                              <Download size={14} aria-hidden="true" />
                              {isBusy ? 'Opening…' : 'Open / Download PDF'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {cardError && (
                      <p
                        role="alert"
                        className="text-sm font-semibold text-(--red)"
                        style={{ margin: 0 }}
                      >
                        {cardError}
                      </p>
                    )}
                  </article>
                )
              })}
            </section>
          )
        ) : displayedApps.length === 0 ? (
          <section className="card">
            <p className="text-sm opacity-75" style={{ margin: 0 }}>
              {appFilter === 'pending'
                ? 'No pending applications right now.'
                : appFilter === 'accepted'
                ? 'No accepted applications yet.'
                : appFilter === 'rejected'
                ? 'No rejected or cancelled applications.'
                : "You haven't submitted any applications yet."}
            </p>
          </section>
        ) : (
          <section
            className="grid gap-4"
            style={{ overflowX: 'auto' }}
            aria-label="My applications"
          >
            {displayedApps.map(app => {
              const issuedDoc = getIssuedDoc(app)
              const busyKey = getEntryBusyKey(app, issuedDoc)
              const cardError = busyKey ? actionErrors[busyKey] || '' : ''
              const steps = buildStudentProgressSteps(app)

              return (
                <article
                  key={app._id}
                  className="card"
                  onClick={() => setSelectedAppId(app._id)}
                  style={{
                    padding: '20px 22px',
                    cursor: 'pointer',
                    display: 'grid',
                    gap: cardError ? '10px' : 0,
                  }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(180px, 1fr) 340px 175px',
                      alignItems: 'center',
                      gap: '20px',
                    }}
                  >
                    {/* Left: Certificate Name only */}
                    <div style={{ minWidth: 0 }}>
                      <h2
                        style={{
                          margin: 0,
                          fontSize: '15.5px',
                          fontWeight: 700,
                          color: '#2c1d12',
                          lineHeight: 1.35,
                        }}
                      >
                        {app.document?.name || 'Certificate'}
                      </h2>
                    </div>

                    {/* Middle: Fixed-width Progress Bar (same size on every row) */}
                    <div
                      aria-label="Application progress"
                      style={{
                        width: '340px',
                        minWidth: '340px',
                        maxWidth: '340px',
                        paddingTop: '2px',
                      }}
                    >
                      <ProgressStepper steps={steps} />
                    </div>

                    {/* Right: View Application Button only */}
                    <div
                      style={{
                        width: '175px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                      }}
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setSelectedAppId(app._id)}
                        style={compactBtnStyle}
                      >
                        <Eye size={14} aria-hidden="true" />
                        View Application
                      </button>
                    </div>
                  </div>

                  {cardError && (
                    <p
                      role="alert"
                      className="text-sm font-semibold text-(--red)"
                      style={{ margin: 0 }}
                    >
                      {cardError}
                    </p>
                  )}
                </article>
              )
            })}
          </section>
        )}
      </main>

      {/* VIEW APPLICATION DETAILS MODAL */}
      {selectedApp && (
        <PortalModal
          title={selectedApp.document?.name || 'Application Details'}
          subtitle={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 9px',
                  borderRadius: '999px',
                  ...getStatusPillStyle(selectedApp.status),
                }}
              >
                {formatStatusLabel(selectedApp.status)}
              </span>
              <span>{formatDeliveryMode(selectedDeliveryMode)}</span>
              <span>• Submitted {formatDate(selectedApp.createdAt)}</span>
            </span>
          }
          maxWidth={640}
          zIndex={1000}
          onClose={() => {
            if (!selectedIsBusy) setSelectedAppId('')
          }}
          closeDisabled={selectedIsBusy}
          footer={
            <>
              <div>
                {canCancel(selectedApp) && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setCancelTarget(selectedApp)}
                    disabled={selectedIsBusy}
                    style={{
                      ...compactBtnStyle,
                      color: '#b91c1c',
                      borderColor: 'rgba(185, 28, 28, 0.28)',
                    }}
                  >
                    Cancel Application
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {selectedShowOtp && (
                  <button
                    type="button"
                    className="btn p"
                    onClick={() => handleGenerateOtp(selectedApp, selectedIssuedDoc)}
                    disabled={selectedIsBusy}
                    style={compactBtnStyle}
                  >
                    <KeyRound size={14} aria-hidden="true" />
                    {selectedIsBusy ? 'Generating…' : 'Get Pickup OTP'}
                  </button>
                )}

                {selectedShowDownload && (
                  <button
                    type="button"
                    className="btn p"
                    onClick={() => handleDownloadCertificate(selectedApp, selectedIssuedDoc)}
                    disabled={selectedIsBusy}
                    style={compactBtnStyle}
                  >
                    <Download size={14} aria-hidden="true" />
                    {selectedIsBusy ? 'Opening…' : 'Open / Download PDF'}
                  </button>
                )}

                <button
                  type="button"
                  className="btn"
                  onClick={() => setSelectedAppId('')}
                  disabled={selectedIsBusy}
                  style={compactBtnStyle}
                >
                  Close
                </button>
              </div>
            </>
          }
        >
          {selectedError && (
            <p
              role="alert"
              className="text-sm font-semibold text-(--red)"
              style={{ margin: 0, flexShrink: 0 }}
            >
              {selectedError}
            </p>
          )}

          {selectedShowOtp && (
            <div
              style={{
                backgroundColor: '#eff6ff',
                border: '1px solid rgba(37, 99, 235, 0.22)',
                borderRadius: '10px',
                padding: '11px 14px',
                fontSize: '13px',
                lineHeight: 1.45,
                color: '#1e3a8a',
                flexShrink: 0,
              }}
            >
              Ready at the counter. Click <strong>Get Pickup OTP</strong> below and share the
              6-digit code
              {selectedDocNumber ? ` (with Doc No: ${selectedDocNumber})` : ''} when collecting your
              certificate.
            </div>
          )}

          {/* Reference IDs — clean stacked rows */}
          <div style={modalSectionCardStyle}>
            <p style={modalSectionHeaderStyle}>Reference IDs</p>
            <div>
              {[
                { label: 'Application ID', value: selectedApp._id || '', empty: '—' },
                { label: 'Document Number (Doc No)', value: selectedDocNumber, empty: 'Pending issuance' },
                { label: 'Issued Document ID', value: selectedIssuedId, empty: 'Not issued yet' },
              ].map((item, idx, arr) => (
                <div
                  key={item.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                    padding: '11px 14px',
                    borderBottom:
                      idx === arr.length - 1 ? 'none' : '1px solid rgba(74, 46, 22, 0.08)',
                  }}
                >
                  <div style={{ display: 'grid', gap: '2px', minWidth: 0, flex: '1 1 240px' }}>
                    <span style={{ fontSize: '11.5px', color: '#7a6a61' }}>{item.label}</span>
                    <span
                      style={{
                        fontFamily: item.value ? 'monospace' : 'inherit',
                        fontSize: '13px',
                        fontWeight: item.value ? 600 : 500,
                        color: item.value ? '#2c1d12' : '#8a7a70',
                        wordBreak: 'break-all',
                      }}
                    >
                      {item.value || item.empty}
                    </span>
                  </div>
                  {item.value && (
                    <button
                      type="button"
                      style={compactCopyBtnStyle}
                      onClick={() => copyText(item.label, item.value)}
                    >
                      <Copy size={12} aria-hidden="true" />
                      Copy
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Summary Info */}
          <div style={modalSectionCardStyle}>
            <p style={modalSectionHeaderStyle}>Application Details</p>
            <div
              style={{
                padding: '14px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '14px 18px',
              }}
            >
              {selectedSummaryItems.map(info => (
                <div key={info.label} style={{ display: 'grid', gap: '3px' }}>
                  <span style={{ fontSize: '11.5px', color: '#7a6a61' }}>{info.label}</span>
                  <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#2c1d12' }}>
                    {info.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Submitted Form Information */}
          <div style={modalSectionCardStyle}>
            <p style={modalSectionHeaderStyle}>Submitted Form Information</p>
            <div style={{ padding: '14px' }}>
              {selectedFormEntries.length === 0 ? (
                <p style={{ margin: 0, fontSize: '13px', color: '#7a6a61' }}>
                  No extra form fields were submitted with this application.
                </p>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                    gap: '14px 18px',
                  }}
                >
                  {selectedFormEntries.map(([key, val]) => (
                    <div key={key} style={{ display: 'grid', gap: '3px' }}>
                      <span style={{ fontSize: '11.5px', color: '#7a6a61' }}>
                        {formatFieldLabel(key)}
                      </span>
                      <span
                        style={{
                          fontSize: '13.5px',
                          fontWeight: 600,
                          color: '#2c1d12',
                          wordBreak: 'break-word',
                        }}
                      >
                        {renderFormValue(val)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </PortalModal>
      )}

      {/* APPLY FORM MODAL */}
      {formDoc && (
        <PortalModal
          title={`Apply: ${formDoc.name}`}
          subtitle={
            <span>
              Delivery Mode: <strong>{formatDeliveryMode(formDoc.deliveryMode)}</strong> •{' '}
              {getWorkingDaysLabel(formDoc)}
            </span>
          }
          maxWidth={540}
          zIndex={1050}
          onClose={() => {
            if (!submitting) setFormDoc(null)
          }}
          closeDisabled={submitting}
          footer={
            <>
              <span />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFormDoc(null)}
                  disabled={submitting}
                  style={compactBtnStyle}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="student-apply-form"
                  className="btn p"
                  disabled={submitting || formLoading}
                  style={compactBtnStyle}
                >
                  {submitting ? 'Submitting…' : 'Submit Application'}
                </button>
              </div>
            </>
          }
        >
          {formLoading ? (
            <p className="text-sm opacity-75" style={{ margin: 0 }}>
              Loading application form…
            </p>
          ) : (
            <form
              id="student-apply-form"
              className="grid gap-4"
              onSubmit={handleSubmitApplication}
            >
              {(formDoc.formFields || []).length === 0 ? (
                <p className="text-sm opacity-75" style={{ margin: 0 }}>
                  No extra fields required. Click submit to send your request.
                </p>
              ) : (
                (formDoc.formFields || []).map(field => {
                  const isProfile = field.source === 'studentProfile'
                  const inputType = field.fieldType?.inputType || 'text'
                  const profileKey =
                    field.profileField ||
                    field.sourceField ||
                    field.sourceKey ||
                    field.profileKey ||
                    field.fieldKey

                  if (isProfile) {
                    return (
                      <label key={field.fieldKey} className="grid gap-1 text-sm">
                        <span className="font-semibold">{field.label}</span>
                        <input
                          type="text"
                          value={getProfilePreview(profileKey, user)}
                          disabled
                          readOnly
                          className="opacity-75"
                        />
                      </label>
                    )
                  }

                  if (inputType === 'checkbox') {
                    return (
                      <label key={field.fieldKey} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={Boolean(formValues[field.fieldKey])}
                          onChange={e => updateFieldValue(field.fieldKey, e.target.checked)}
                        />
                        <span>
                          {field.label}
                          {field.required ? ' *' : ''}
                        </span>
                      </label>
                    )
                  }

                  if (inputType === 'file') {
                    return (
                      <label key={field.fieldKey} className="grid gap-1 text-sm">
                        <span className="font-semibold">
                          {field.label}
                          {field.required ? ' *' : ''}
                        </span>
                        <input
                          type="file"
                          accept={field.fieldType?.accept || undefined}
                          onChange={e =>
                            setFiles(prev => ({
                              ...prev,
                              [field.fieldKey]: e.target.files?.[0] || null,
                            }))
                          }
                          required={Boolean(field.required)}
                        />
                      </label>
                    )
                  }

                  if (inputType === 'textarea') {
                    return (
                      <label key={field.fieldKey} className="grid gap-1 text-sm">
                        <span className="font-semibold">
                          {field.label}
                          {field.required ? ' *' : ''}
                        </span>
                        <textarea
                          rows={3}
                          placeholder={field.placeholder || ''}
                          value={formValues[field.fieldKey] ?? ''}
                          onChange={e => updateFieldValue(field.fieldKey, e.target.value)}
                          required={Boolean(field.required)}
                        />
                      </label>
                    )
                  }

                  if (inputType === 'select') {
                    const options = Array.isArray(field.options) ? field.options : []
                    return (
                      <label key={field.fieldKey} className="grid gap-1 text-sm">
                        <span className="font-semibold">
                          {field.label}
                          {field.required ? ' *' : ''}
                        </span>
                        <select
                          value={formValues[field.fieldKey] ?? ''}
                          onChange={e => updateFieldValue(field.fieldKey, e.target.value)}
                          required={Boolean(field.required)}
                        >
                          <option value="">Select…</option>
                          {options.map((opt, idx) => {
                            const val = typeof opt === 'object' ? opt.value : opt
                            const lbl = typeof opt === 'object' ? opt.label : opt
                            return (
                              <option key={val ?? idx} value={val}>
                                {lbl}
                              </option>
                            )
                          })}
                        </select>
                      </label>
                    )
                  }

                  return (
                    <label key={field.fieldKey} className="grid gap-1 text-sm">
                      <span className="font-semibold">
                        {field.label}
                        {field.required ? ' *' : ''}
                      </span>
                      <input
                        type={inputType}
                        placeholder={field.placeholder || ''}
                        value={formValues[field.fieldKey] ?? ''}
                        onChange={e => updateFieldValue(field.fieldKey, e.target.value)}
                        required={Boolean(field.required)}
                      />
                    </label>
                  )
                })
              )}

              {formError && (
                <p role="alert" className="text-sm font-semibold text-(--red)" style={{ margin: 0 }}>
                  {formError}
                </p>
              )}
            </form>
          )}
        </PortalModal>
      )}

      {/* CANCEL CONFIRMATION MODAL */}
      {cancelTarget && (
        <PortalModal
          title="Cancel Application"
          maxWidth={440}
          zIndex={1100}
          onClose={() => {
            if (!busyId) setCancelTarget(null)
          }}
          closeDisabled={Boolean(busyId)}
          footer={
            <>
              <span />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setCancelTarget(null)}
                  disabled={busyId === cancelTarget._id}
                  style={compactBtnStyle}
                >
                  Keep
                </button>
                <button
                  type="button"
                  className="btn p"
                  onClick={handleConfirmCancel}
                  disabled={busyId === cancelTarget._id}
                  style={compactBtnStyle}
                >
                  {busyId === cancelTarget._id ? 'Cancelling…' : 'Yes, Cancel'}
                </button>
              </div>
            </>
          }
        >
          <p className="text-sm" style={{ margin: 0, color: '#4a382e' }}>
            Cancel your request for{' '}
            <strong>{cancelTarget.document?.name || 'this certificate'}</strong>? This cannot be
            undone.
          </p>
        </PortalModal>
      )}

      {/* PICKUP OTP MODAL */}
      {otpInfo && (
        <PortalModal
          title="Pickup OTP"
          subtitle={otpInfo.docName}
          maxWidth={420}
          zIndex={1150}
          onClose={() => setOtpInfo(null)}
          footer={
            <>
              <span />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => copyText('OTP', otpInfo.otp)}
                  style={compactBtnStyle}
                >
                  <Copy size={13} aria-hidden="true" />
                  Copy OTP
                </button>
                <button
                  type="button"
                  className="btn p"
                  onClick={() => setOtpInfo(null)}
                  style={compactBtnStyle}
                >
                  Done
                </button>
              </div>
            </>
          }
        >
          <div style={{ display: 'grid', gap: '12px', textAlign: 'center' }}>
            <div
              style={{
                fontSize: '32px',
                fontWeight: 800,
                letterSpacing: '0.2em',
                color: '#2c1d12',
                backgroundColor: '#faf7f3',
                border: '1px solid rgba(74, 46, 22, 0.14)',
                borderRadius: '10px',
                padding: '12px 16px',
              }}
            >
              {otpInfo.otp}
            </div>

            {otpInfo.expiresAt && (
              <p style={{ margin: 0, fontSize: '12px', color: '#6f5a4f' }}>
                Valid until {formatDate(otpInfo.expiresAt)} {formatTime(otpInfo.expiresAt)}
              </p>
            )}

            <div
              style={{
                backgroundColor: '#faf7f3',
                border: '1px solid rgba(74, 46, 22, 0.14)',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'grid',
                gap: '6px',
                fontSize: '12px',
                textAlign: 'left',
              }}
            >
              {otpInfo.documentNumber && (
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: '#7a6a61' }}>Doc No:</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all' }}>
                    {otpInfo.documentNumber}
                  </span>
                </div>
              )}
              {otpInfo.applicationId && (
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: '#7a6a61' }}>Application ID:</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all' }}>
                    {otpInfo.applicationId}
                  </span>
                </div>
              )}
              {otpInfo.issuedId && (
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: '#7a6a61' }}>Issued ID:</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all' }}>
                    {otpInfo.issuedId}
                  </span>
                </div>
              )}
            </div>
          </div>
        </PortalModal>
      )}
    </div>
  )
}

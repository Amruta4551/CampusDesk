import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  X,
  FileText,
  Check,
  CheckCircle2,
  Clock,
  Send,
} from 'lucide-react'
import api from '../api'
import OfficeHeader from '../components/OfficeHeader'
import { useToast } from '../components/Toast'
import './adminPages.css'

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'AWAITING_COLLECTION', label: 'Awaiting Collection' },
  { value: 'ISSUED', label: 'Issued' },
  { value: 'COLLECTED', label: 'Collected' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const UPPER_ACRONYMS = new Set(['HOD', 'PRN', 'VC', 'VP', 'CEO', 'IT', 'HR'])

const formatRoleLabel = (value) => {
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

const formatDateTime = (value) => {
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

const formatFieldLabel = (key) =>
  String(key || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, char => char.toUpperCase())

const getIssuedDocObject = (app) =>
  app?.issuedDocument && typeof app.issuedDocument === 'object'
    ? app.issuedDocument
    : null

const getIssuedDocId = (app) => {
  const issuedObj = getIssuedDocObject(app)
  return (
    issuedObj?._id ||
    issuedObj?.id ||
    app?.issuedDocumentId ||
    app?.issuedDocId ||
    (typeof app?.issuedDocument === 'string' ? app.issuedDocument : '') ||
    ''
  )
}

const getDocumentNumber = (app) => {
  const issuedObj = getIssuedDocObject(app)
  return (
    issuedObj?.documentNumber ||
    issuedObj?.docNumber ||
    app?.documentNumber ||
    app?.docNumber ||
    ''
  )
}

const getDefaultOtpIdentifier = (app) =>
  getDocumentNumber(app) || getIssuedDocId(app) || app?._id || ''

const getTaskActionPerson = (task) =>
  task?.approvedBy?.name ||
  task?.actionBy?.name ||
  task?.completedBy?.name ||
  task?.performedBy?.name ||
  task?.actedBy?.staffProfile?.name ||
  (task?.actedBy?.role === 'admin' ? 'Admin' : '') ||
  task?.actedBy?.email ||
  ''

const getTaskAssignedPerson = (task) =>
  task?.assignedTo?.name ||
  task?.staff?.name ||
  ''

const getHistoryPersonName = (log) =>
  log?.performedBy?.name ||
  log?.actionBy?.name ||
  log?.staff?.name ||
  log?.user?.name ||
  ''

const getTaskRoleLabel = (task, idx) => {
  if (task?.designation) return formatRoleLabel(task.designation)
  if (task?.approverRole) return formatRoleLabel(task.approverRole)
  if (task?.stageName) return task.stageName
  return `Stage ${task?.stageNumber ?? idx + 1}`
}

const findHistoryForTask = (task, history = []) => {
  if (!Array.isArray(history) || !history.length || !task) return null
  const matches = history.filter(log => {
    if (task._id && (log.task === task._id || log.taskId === task._id)) return true
    if (
      task.stageNumber != null &&
      log.stageNumber != null &&
      Number(log.stageNumber) === Number(task.stageNumber)
    ) {
      return true
    }
    if (
      task.stageName &&
      log.stageName &&
      log.stageName.trim().toLowerCase() === task.stageName.trim().toLowerCase()
    ) {
      return true
    }
    return false
  })
  if (!matches.length) return null
  return [...matches].sort((a, b) => {
    const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0
    const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0
    return ta - tb
  })[matches.length - 1]
}

const hasPopulatedTasks = (list) =>
  Array.isArray(list) &&
  list.length > 0 &&
  typeof list[0] === 'object' &&
  list[0] !== null &&
  ('status' in list[0] || 'stageName' in list[0] || 'designation' in list[0])

const isTaskDone = (task) => ['APPROVED', 'COMPLETED'].includes(task?.status)
const isTaskActive = (task) => ['PENDING', 'IN_PROGRESS', 'ACTIVE', 'OPEN'].includes(task?.status)

const statusBadgeClass = (status) => {
  switch (status) {
    case 'APPROVED':
    case 'ISSUED':
    case 'COLLECTED':
      return 'cd-badge-success'
    case 'REJECTED':
    case 'CANCELLED':
      return 'cd-badge-danger'
    case 'AWAITING_COLLECTION':
    case 'IN_PROGRESS':
      return 'cd-badge-info'
    default:
      return 'cd-badge-warning'
  }
}

function buildProgressSteps(app, rawTasks = [], rawHistory = []) {
  const status = app?.status
  const tasks = Array.isArray(rawTasks)
    ? [...rawTasks].sort((a, b) => (a.stageNumber ?? 0) - (b.stageNumber ?? 0))
    : []

  if (tasks.length === 0) {
    const isExplicitEmptyWorkflow =
      Array.isArray(app?.document?.approvalWorkflow) &&
      app.document.approvalWorkflow.length === 0

    if (status === 'COLLECTED') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'col', label: 'Collected', subLabel: 'Done', state: 'done', tooltip: 'Document collected by student' },
      ]
    }
    if (status === 'ISSUED') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'iss', label: 'Issued', subLabel: 'Done', state: 'done', tooltip: 'Document issued to student' },
      ]
    }
    if (status === 'AWAITING_COLLECTION') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'pic', label: 'Counter', subLabel: 'Pickup', state: 'info', tooltip: 'Ready for hard-copy pickup' },
      ]
    }
    if (status === 'APPROVED') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'iss', label: 'Issue', subLabel: 'To issue', state: 'active', tooltip: 'Ready to be issued by staff or admin' },
      ]
    }
    if (status === 'REJECTED') {
      return [
        { key: 'sub', label: 'Submitted', subLabel: 'Done', state: 'done', tooltip: 'Application submitted' },
        { key: 'rej', label: 'Rejected', subLabel: 'Stopped', state: 'rejected', tooltip: 'Application rejected' },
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
      {
        key: 'direct',
        label: isExplicitEmptyWorkflow ? 'Direct' : 'Issue',
        subLabel: isExplicitEmptyWorkflow ? 'No workflow' : 'Ready / Review',
        state: 'active',
        tooltip: isExplicitEmptyWorkflow
          ? 'No approval workflow required — ready for issuance or pickup'
          : 'No approval stages attached — staff or admin can process',
      },
    ]
  }

  let foundActive = false
  const steps = tasks.map((task, idx) => {
    const stageNum = task.stageNumber ?? idx + 1
    const roleLabel = getTaskRoleLabel(task, idx)
    const historyLog = findHistoryForTask(task, rawHistory)
    const historyPerson = getHistoryPersonName(historyLog)
    const actionPerson = getTaskActionPerson(task) || historyPerson
    const assignedPerson = getTaskAssignedPerson(task)

    if (isTaskDone(task)) {
      const displayLabel = actionPerson || assignedPerson || roleLabel
      const subLabel =
        (actionPerson || assignedPerson) && displayLabel.toLowerCase() !== roleLabel.toLowerCase()
          ? roleLabel
          : 'Passed'
      return {
        key: task._id || `stage-${stageNum}`,
        number: stageNum,
        label: displayLabel,
        subLabel,
        state: status === 'CANCELLED' ? 'muted-done' : 'done',
        tooltip: `${task.stageName || roleLabel} — Passed by ${displayLabel}`,
      }
    }

    if (task.status === 'REJECTED') {
      const displayLabel = actionPerson || assignedPerson || roleLabel
      return {
        key: task._id || `stage-${stageNum}`,
        number: stageNum,
        label: displayLabel,
        subLabel: 'Rejected',
        state: 'rejected',
        tooltip: `${task.stageName || roleLabel} — Rejected by ${displayLabel}${historyLog?.remarks ? ` (${historyLog.remarks})` : ''}`,
      }
    }

    if (status !== 'CANCELLED' && status !== 'REJECTED' && !foundActive && isTaskActive(task)) {
      foundActive = true
      const displayLabel = assignedPerson || roleLabel
      return {
        key: task._id || `stage-${stageNum}`,
        number: stageNum,
        label: displayLabel,
        subLabel: 'With now',
        state: 'active',
        tooltip: `${task.stageName || roleLabel} — Currently with ${displayLabel}`,
      }
    }

    return {
      key: task._id || `stage-${stageNum}`,
      number: stageNum,
      label: roleLabel,
      subLabel: status === 'CANCELLED' || status === 'REJECTED' ? '—' : 'Pending',
      state: 'upcoming',
      tooltip: `${task.stageName || roleLabel} — ${status === 'CANCELLED' || status === 'REJECTED' ? 'Not reached' : 'Pending'}`,
    }
  })

  if (status === 'COLLECTED') {
    steps.push({
      key: 'outcome',
      label: 'Collected',
      subLabel: 'Done',
      state: 'done',
      tooltip: 'Document collected by student',
    })
  } else if (status === 'ISSUED') {
    steps.push({
      key: 'outcome',
      label: 'Issued',
      subLabel: 'Done',
      state: 'done',
      tooltip: 'Document issued to student',
    })
  } else if (status === 'AWAITING_COLLECTION') {
    steps.push({
      key: 'outcome',
      label: 'Counter',
      subLabel: 'Pickup',
      state: 'info',
      tooltip: 'Approved and waiting for student pickup',
    })
  } else if (status === 'APPROVED') {
    steps.push({
      key: 'outcome',
      label: 'Issue',
      subLabel: 'To issue',
      state: 'active',
      tooltip: 'All approvals done — ready to be issued by staff or admin',
    })
  } else if (status === 'CANCELLED') {
    steps.push({
      key: 'outcome',
      label: 'Cancelled',
      subLabel: 'Closed',
      state: 'cancelled',
      tooltip: 'Application was cancelled',
    })
  }

  return steps
}

const getStepCircleStyle = (state) => {
  switch (state) {
    case 'done':
      return {
        backgroundColor: '#1f7a4c',
        border: '2px solid #1f7a4c',
        color: '#ffffff',
      }
    case 'muted-done':
      return {
        backgroundColor: '#8d8078',
        border: '2px solid #8d8078',
        color: '#ffffff',
      }
    case 'active':
      return {
        backgroundColor: '#fffbeb',
        border: '2.5px solid #d97706',
        color: '#b45309',
      }
    case 'info':
      return {
        backgroundColor: '#eff6ff',
        border: '2.5px solid #2563eb',
        color: '#1d4ed8',
      }
    case 'rejected':
      return {
        backgroundColor: '#dc2626',
        border: '2px solid #dc2626',
        color: '#ffffff',
      }
    case 'cancelled':
      return {
        backgroundColor: '#e5ddd5',
        border: '2px solid #9c8f87',
        color: '#6b5c53',
      }
    default:
      return {
        backgroundColor: '#f7f2ec',
        border: '2px solid #d5c8bb',
        color: '#8a7a70',
      }
  }
}

const getStepLabelColor = (state) => {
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

const getConnectorColor = (prevState) => {
  if (prevState === 'done') return '#1f7a4c'
  if (prevState === 'muted-done') return '#a39790'
  return '#ddd3c8'
}

export default function AdminApplications({ user }) {
  const navigate = useNavigate()
  const { showSuccess, showError, showWarning } = useToast()
  const requestIdRef = useRef(0)

  const [applications, setApplications] = useState([])
  const [tasksByAppId, setTasksByAppId] = useState({})
  const [historyByAppId, setHistoryByAppId] = useState({})
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Detail modal state
  const [selectedApp, setSelectedApp] = useState(null)
  const [appTasks, setAppTasks] = useState([])
  const [tasksLoadedOk, setTasksLoadedOk] = useState(false)
  const [appHistory, setAppHistory] = useState([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [downloadBusy, setDownloadBusy] = useState(false)
  const [actionMsg, setActionMsg] = useState('')
  const [actionTone, setActionTone] = useState('info')

  // Pickup OTP verification state inside modal
  const [otpIdentifier, setOtpIdentifier] = useState('')
  const [otpCode, setOtpCode] = useState('')

  // Any staff/admin (regardless of department or designation) can issue and verify handover
  const isStaffOrAdmin = Boolean(
    user && String(user.role || '').toLowerCase() !== 'student'
  )

  useEffect(() => {
    fetchApplications()
  }, [page, statusFilter])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && selectedApp && !actionBusy && !downloadBusy) {
        setSelectedApp(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedApp, actionBusy, downloadBusy])

  const fetchApplications = async () => {
    const reqId = ++requestIdRef.current
    setLoading(true)
    setError('')
    try {
      const res = await api.getApplications({
        page,
        limit: 10,
        status: statusFilter,
      })
      if (reqId !== requestIdRef.current) return

      const list = res.applications || []
      setApplications(list)
      setPagination(res.pagination)

      const resolvedTasks = {}
      const missingTaskIds = []
      list.forEach(app => {
        if (hasPopulatedTasks(app.tasks)) {
          resolvedTasks[app._id] = app.tasks
        } else if (app._id) {
          missingTaskIds.push(app._id)
        }
      })
      setTasksByAppId(resolvedTasks)
      setHistoryByAppId({})

      if (missingTaskIds.length > 0) {
        const taskResults = await Promise.allSettled(
          missingTaskIds.map(id =>
            api.getApplicationTasks(id).then(tasks => ({ id, tasks }))
          )
        )
        if (reqId !== requestIdRef.current) return
        taskResults.forEach(r => {
          if (r.status === 'fulfilled' && Array.isArray(r.value.tasks)) {
            resolvedTasks[r.value.id] = r.value.tasks
          }
        })
        setTasksByAppId({ ...resolvedTasks })
      }

      const historyNeededIds = list
        .filter(app => {
          const tasks = resolvedTasks[app._id] || []
          return tasks.some(
            t => (isTaskDone(t) || t.status === 'REJECTED') && !getTaskActionPerson(t)
          )
        })
        .map(app => app._id)

      if (historyNeededIds.length > 0) {
        const histResults = await Promise.allSettled(
          historyNeededIds.map(id =>
            api.getApplicationHistory(id).then(history => ({ id, history }))
          )
        )
        if (reqId !== requestIdRef.current) return
        const fetchedHistory = {}
        histResults.forEach(r => {
          if (r.status === 'fulfilled' && Array.isArray(r.value.history)) {
            fetchedHistory[r.value.id] = r.value.history
          }
        })
        if (Object.keys(fetchedHistory).length > 0) {
          setHistoryByAppId(fetchedHistory)
        }
      }
    } catch (err) {
      if (reqId !== requestIdRef.current) return
      const msg = err.message || 'Failed to load applications.'
      setError(msg)
      showError(msg)
    } finally {
      if (reqId === requestIdRef.current) setLoading(false)
    }
  }

  const handleOpenApplication = async (appId, preserveMessage = false) => {
    setDetailLoading(true)
    if (!preserveMessage) {
      setActionMsg('')
      setOtpCode('')
    }
    setError('')
    try {
      const app = await api.getApplicationById(appId)
      const [tasksRes, historyRes] = await Promise.allSettled([
        api.getApplicationTasks(appId),
        api.getApplicationHistory(appId),
      ])

      const tasks = tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)
        ? tasksRes.value
        : []
      const history = historyRes.status === 'fulfilled' && Array.isArray(historyRes.value)
        ? historyRes.value
        : []

      setSelectedApp(app)
      setAppTasks(tasks)
      setTasksLoadedOk(tasksRes.status === 'fulfilled')
      setAppHistory(history)
      setOtpIdentifier(prev => {
        const nextDefault = getDefaultOtpIdentifier(app)
        if (!preserveMessage || !prev || prev === appId) {
          return nextDefault
        }
        return prev
      })
      if (tasksRes.status === 'fulfilled') {
        setTasksByAppId(prev => ({ ...prev, [appId]: tasks }))
      }
      if (historyRes.status === 'fulfilled') {
        setHistoryByAppId(prev => ({ ...prev, [appId]: history }))
      }
    } catch (err) {
      const msg = err.message || 'Failed to load application details.'
      setError(msg)
      showError(msg)
    } finally {
      setDetailLoading(false)
    }
  }

  const handleIssueDocument = async () => {
    if (!selectedApp) return
    const deliveryMode = selectedApp.deliveryMode || selectedApp.document?.deliveryMode || 'SOFT_COPY'
    setActionBusy(true)
    setActionMsg('')
    try {
      if (deliveryMode === 'SOFT_COPY') {
        await api.issueSoftCopy(selectedApp._id)
        const msg = 'Soft-copy PDF generated and issued successfully.'
        setActionTone('success')
        setActionMsg(msg)
        showSuccess(msg)
      } else {
        await api.issueHardCopy(selectedApp._id)
        const msg = 'Marked ready for collection. Student can now generate a pickup OTP from the backend.'
        setActionTone('success')
        setActionMsg(msg)
        showSuccess(msg)
      }
      await handleOpenApplication(selectedApp._id, true)
      fetchApplications()
    } catch (err) {
      const msg = err.message || 'Failed to issue document.'
      setActionTone('error')
      setActionMsg(msg)
      showError(msg)
    } finally {
      setActionBusy(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    if (!selectedApp) return
    const cleanId = String(otpIdentifier || getDefaultOtpIdentifier(selectedApp)).trim()
    const cleanOtp = String(otpCode || '').trim()

    if (!cleanId) {
      const msg = 'Please enter the Document Number, Issued Document ID, or Application ID.'
      setActionTone('error')
      setActionMsg(msg)
      showWarning(msg)
      return
    }
    if (!/^\d{6}$/.test(cleanOtp)) {
      const msg = 'Please enter the 6-digit pickup OTP.'
      setActionTone('error')
      setActionMsg(msg)
      showWarning(msg)
      return
    }

    setActionBusy(true)
    setActionMsg('')
    try {
      await api.verifyCollectionOtp(cleanId, cleanOtp)
      const msg = 'Pickup OTP verified. Document marked as collected.'
      setActionTone('success')
      setActionMsg(msg)
      setOtpCode('')
      showSuccess(msg)
      await handleOpenApplication(selectedApp._id, true)
      fetchApplications()
    } catch (err) {
      const msg = err.message || 'OTP verification failed. Please check the code and identifier.'
      setActionTone('error')
      setActionMsg(msg)
      showError(msg)
    } finally {
      setActionBusy(false)
    }
  }

  const handleDownloadPdf = async () => {
    if (!selectedApp) return
    const issuedObj = getIssuedDocObject(selectedApp)
    const issuedId = getIssuedDocId(selectedApp)
    const docNumber = getDocumentNumber(selectedApp)
    const directUrl = issuedObj?.fileUrl || selectedApp?.fileUrl || ''

    setActionMsg('')
    setDownloadBusy(true)
    try {
      if (!issuedId && directUrl) {
        window.open(directUrl, '_blank', 'noopener,noreferrer')
        showSuccess('Opening certificate PDF.')
        return
      }
      const downloadId = issuedId || docNumber || selectedApp._id
      if (!downloadId) {
        throw new Error('No issued document identifier is available for download.')
      }
      const baseName = docNumber || selectedApp.document?.name || 'certificate'
      const safeName =
        String(baseName)
          .trim()
          .replace(/[^a-z0-9-_]+/gi, '_')
          .replace(/^_+|_+$/g, '') || 'certificate'

      await api.downloadIssuedDocument(downloadId, `${safeName}.pdf`)
      showSuccess('Opening / downloading certificate PDF.')
    } catch (err) {
      const msg = err.message || 'Could not download certificate PDF.'
      setActionTone('error')
      setActionMsg(msg)
      showError(msg)
    } finally {
      setDownloadBusy(false)
    }
  }

  const visibleApps = applications.filter(app => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return true
    const steps = buildProgressSteps(app, tasksByAppId[app._id], historyByAppId[app._id])
    const text = [
      app._id,
      getIssuedDocId(app),
      getDocumentNumber(app),
      app.student?.name,
      app.student?.prn,
      app.document?.name,
      app.document?.code,
      app.status,
      ...steps.map(s => s.label),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return text.includes(q)
  })

  const totalPages = pagination?.totalPages || 1
  const hasFilters = Boolean(searchTerm.trim() || statusFilter)

  // Modal derived flags
  const selectedIssuedObj = selectedApp ? getIssuedDocObject(selectedApp) : null
  const selectedIssuedId = selectedApp ? getIssuedDocId(selectedApp) : ''
  const selectedDocNumber = selectedApp ? getDocumentNumber(selectedApp) : ''
  const selectedDeliveryMode =
    selectedApp?.deliveryMode || selectedApp?.document?.deliveryMode || 'SOFT_COPY'
  const selectedIsHardCopy = String(selectedDeliveryMode).toUpperCase().includes('HARD')
  const isZeroStageDoc = Boolean(
    selectedApp &&
      ((Array.isArray(selectedApp.document?.approvalWorkflow) &&
        selectedApp.document.approvalWorkflow.length === 0) ||
        (tasksLoadedOk && appTasks.length === 0))
  )
  const canIssueSelected = Boolean(
    selectedApp &&
      isStaffOrAdmin &&
      (selectedApp.status === 'APPROVED' ||
        (isZeroStageDoc && ['PENDING', 'IN_PROGRESS'].includes(selectedApp.status)))
  )
  const canVerifySelectedOtp = Boolean(
    selectedApp &&
      isStaffOrAdmin &&
      selectedIsHardCopy &&
      ['AWAITING_COLLECTION', 'ISSUED'].includes(selectedApp.status)
  )
  const canDownloadSelectedPdf = Boolean(
    selectedApp &&
      !selectedIsHardCopy &&
      (['ISSUED', 'COLLECTED'].includes(selectedApp.status) ||
        selectedIssuedObj?.fileUrl ||
        selectedApp?.fileUrl)
  )

  const identifierOptions = selectedApp
    ? [
        selectedDocNumber ? { label: `Doc No: ${selectedDocNumber}`, value: selectedDocNumber } : null,
        selectedIssuedId ? { label: 'Issued ID', value: selectedIssuedId } : null,
        selectedApp._id ? { label: 'Application ID', value: selectedApp._id } : null,
      ].filter(Boolean)
    : []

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
              <h1 className="cd-banner-title">Student Applications</h1>
              <p className="cd-banner-subtitle">
                Review student document requests, approval progress, issue documents, and verify pickup OTPs
              </p>
            </div>
            <span className="cd-banner-ring cd-banner-ring-lg" aria-hidden="true" />
            <span className="cd-banner-ring cd-banner-ring-sm" aria-hidden="true" />
          </section>

          <div className="cd-toolbar">
            <input
              type="search"
              placeholder="Filter by student name, PRN, document, Doc No, or approver..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="cd-input cd-search-input"
              aria-label="Filter applications"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
              className="cd-select cd-filter-select"
              aria-label="Filter by status"
            >
              {STATUS_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <div className="cd-toolbar-actions">
              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('')
                    setStatusFilter('')
                    setPage(1)
                  }}
                  className="cd-btn cd-btn-secondary"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={fetchApplications}
                disabled={loading}
                className="cd-btn cd-btn-primary"
              >
                Refresh
              </button>
            </div>
          </div>

          {error && (
            <div className="cd-alert cd-alert-error" role="alert">
              <span>{error}</span>
              <button
                type="button"
                onClick={fetchApplications}
                className="cd-btn cd-btn-secondary cd-btn-sm"
              >
                Retry
              </button>
            </div>
          )}

          <div className="cd-list">
            {loading ? (
              <div className="cd-state-card" role="status">Loading applications...</div>
            ) : visibleApps.length === 0 ? (
              <div className="cd-state-card">No student applications found.</div>
            ) : (
              visibleApps.map(app => {
                const steps = buildProgressSteps(
                  app,
                  tasksByAppId[app._id],
                  historyByAppId[app._id]
                )
                const docNo = getDocumentNumber(app)
                return (
                  <article
                    key={app._id}
                    onClick={() => handleOpenApplication(app._id)}
                    className="cd-card cd-card-interactive"
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '20px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div
                        className="cd-card-info"
                        style={{ flex: '1 1 170px', minWidth: 0 }}
                      >
                        <h2 className="cd-card-title">
                          {app.student?.name || 'Student'}
                        </h2>
                        <p className="cd-card-meta">
                          {app.document?.name || 'Document'}
                          {docNo ? (
                            <>
                              {' • '}
                              <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                                Doc No: {docNo}
                              </span>
                            </>
                          ) : null}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleOpenApplication(app._id)
                        }}
                        className="cd-btn cd-btn-secondary cd-btn-sm"
                        style={{ flexShrink: 0 }}
                      >
                        View Details
                      </button>

                      <div
                        aria-label="Approval progress"
                        style={{
                          flex: '0 1 400px',
                          minWidth: '250px',
                          maxWidth: '100%',
                          overflowX: 'auto',
                          paddingTop: '2px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            width: '100%',
                          }}
                        >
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
                                  minWidth: '72px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    width: '100%',
                                  }}
                                >
                                  <div
                                    style={{
                                      flex: 1,
                                      height: '2.5px',
                                      backgroundColor: leftColor,
                                    }}
                                  />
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
                                          backgroundColor:
                                            step.state === 'info' ? '#2563eb' : '#d97706',
                                        }}
                                      />
                                    ) : (
                                      step.number ?? ''
                                    )}
                                  </div>
                                  <div
                                    style={{
                                      flex: 1,
                                      height: '2.5px',
                                      backgroundColor: rightColor,
                                    }}
                                  />
                                </div>

                                <span
                                  style={{
                                    marginTop: '6px',
                                    fontSize: '11.5px',
                                    fontWeight: 600,
                                    lineHeight: 1.2,
                                    color: getStepLabelColor(step.state),
                                    textAlign: 'center',
                                    maxWidth: '92px',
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
                                      maxWidth: '92px',
                                    }}
                                  >
                                    {step.subLabel}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })
            )}
          </div>

          {totalPages > 1 && (
            <nav className="cd-pagination" aria-label="Application pages">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
                className="cd-btn cd-btn-secondary cd-btn-sm"
              >
                Previous
              </button>
              <span className="cd-page-pill">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
                className="cd-btn cd-btn-secondary cd-btn-sm"
              >
                Next
              </button>
            </nav>
          )}
        </div>
      </main>

      {detailLoading && (
        <div className="cd-loading-overlay">
          <div className="cd-loading-pill" role="status">Loading application details...</div>
        </div>
      )}

      {selectedApp && (
        <div
          className="cd-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Application Details"
          onClick={(e) => {
            if (e.target === e.currentTarget && !actionBusy && !downloadBusy) {
              setSelectedApp(null)
            }
          }}
        >
          <div className="cd-modal cd-modal-md">
            <div className="cd-modal-header">
              <div className="cd-modal-title-wrap">
                <span className="cd-card-icon">
                  <FileText size={19} />
                </span>
                <div>
                  <h2 className="cd-modal-title">{selectedApp.document?.name || 'Document'}</h2>
                  <p className="cd-modal-subtitle">
                    Application ID: {selectedApp._id} • {selectedDeliveryMode.replace('_', ' ')}
                    {selectedDocNumber ? ` • Doc No: ${selectedDocNumber}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                disabled={actionBusy || downloadBusy}
                className="cd-icon-btn"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="cd-modal-body">
              {actionMsg && (
                <div
                  className={`cd-alert ${
                    actionTone === 'success'
                      ? 'cd-alert-success'
                      : actionTone === 'error'
                      ? 'cd-alert-error'
                      : 'cd-alert-info'
                  }`}
                  role="status"
                >
                  <span>{actionMsg}</span>
                </div>
              )}

              <div className="cd-section cd-info-grid">
                <div>
                  <p className="cd-info-label">Student</p>
                  <p className="cd-info-value">{selectedApp.student?.name || '—'}</p>
                </div>
                <div>
                  <p className="cd-info-label">PRN</p>
                  <p className="cd-info-value">{selectedApp.student?.prn || '—'}</p>
                </div>
                <div>
                  <p className="cd-info-label">Department</p>
                  <p className="cd-info-value">
                    {selectedApp.student?.departmentId?.name || selectedApp.student?.department?.name || '—'}
                  </p>
                </div>
                <div>
                  <p className="cd-info-label">Status</p>
                  <span className={`cd-badge ${statusBadgeClass(selectedApp.status)}`}>
                    {selectedApp.status?.replace(/_/g, ' ')}
                  </span>
                </div>
                {selectedDocNumber && (
                  <div>
                    <p className="cd-info-label">Document Number</p>
                    <p className="cd-info-value" style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                      {selectedDocNumber}
                    </p>
                  </div>
                )}
                {selectedIssuedId && (
                  <div>
                    <p className="cd-info-label">Issued Document ID</p>
                    <p
                      className="cd-info-value"
                      style={{ fontFamily: 'monospace', fontSize: '12px', wordBreak: 'break-all' }}
                    >
                      {selectedIssuedId}
                    </p>
                  </div>
                )}
              </div>

              {/* Submitted Form Data */}
              <div className="cd-section">
                <p className="cd-section-label" style={{ marginBottom: 8 }}>Submitted Form Data</p>
                {selectedApp.formData && Object.keys(selectedApp.formData).length > 0 ? (
                  <div className="cd-detail-list">
                    {Object.entries(selectedApp.formData).map(([key, val]) => {
                      const isUrl = typeof val === 'string' && /^https?:\/\//i.test(val.trim())
                      const displayVal =
                        val === null || val === undefined || val === ''
                          ? '—'
                          : typeof val === 'boolean'
                          ? val ? 'Yes' : 'No'
                          : typeof val === 'object'
                          ? JSON.stringify(val)
                          : String(val)
                      return (
                        <div
                          key={key}
                          className="cd-detail-row"
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '12px',
                          }}
                        >
                          <span className="cd-info-label" style={{ margin: 0, flexShrink: 0 }}>
                            {formatFieldLabel(key)}
                          </span>
                          {isUrl ? (
                            <a
                              href={val.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="cd-btn cd-btn-secondary cd-btn-sm"
                            >
                              Open File
                            </a>
                          ) : (
                            <span
                              className="cd-info-value"
                              style={{ margin: 0, textAlign: 'right', wordBreak: 'break-word' }}
                            >
                              {displayVal}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="cd-card-meta" style={{ margin: 0 }}>
                    No additional form fields submitted.
                  </p>
                )}
              </div>

              {/* Approval Workflow Stages */}
              <div className="cd-section">
                <p className="cd-section-label" style={{ marginBottom: 8 }}>Approval Stages</p>
                {appTasks.length === 0 ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      backgroundColor: '#f7f2ec',
                      fontSize: '13px',
                      color: '#6b5c53',
                    }}
                  >
                    <Clock size={15} aria-hidden="true" />
                    <span>
                      No approval workflow stages configured for this document — any staff or admin can issue it directly.
                    </span>
                  </div>
                ) : (
                  <div className="cd-detail-list">
                    {[...appTasks]
                      .sort((a, b) => (a.stageNumber ?? 0) - (b.stageNumber ?? 0))
                      .map((task, idx) => {
                        const historyLog = findHistoryForTask(task, appHistory)
                        const actor = getTaskActionPerson(task) || getHistoryPersonName(historyLog)
                        const roleLabel = getTaskRoleLabel(task, idx)
                        const actedAt = task.actedAt || task.decidedAt || historyLog?.timestamp || task.updatedAt
                        const remarks = task.remarks || historyLog?.remarks
                        return (
                          <div
                            key={task._id || idx}
                            className="cd-detail-row"
                            style={{
                              display: 'grid',
                              gap: '4px',
                              padding: '10px 12px',
                              borderRadius: '10px',
                              border: '1px solid rgba(74, 46, 22, 0.14)',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '8px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <strong style={{ fontSize: '13.5px' }}>
                                Stage {task.stageNumber ?? idx + 1}: {task.stageName || roleLabel}
                              </strong>
                              <span className={`cd-badge ${statusBadgeClass(task.status)}`}>
                                {String(task.status || 'PENDING').replace(/_/g, ' ')}
                              </span>
                            </div>
                            <span className="cd-card-meta" style={{ margin: 0 }}>
                              {roleLabel}
                              {actor ? ` • By ${actor}` : ''}
                              {actedAt && task.status !== 'PENDING' ? ` • ${formatDateTime(actedAt)}` : ''}
                            </span>
                            {remarks && (
                              <span style={{ fontSize: '12.5px', fontStyle: 'italic', color: '#5c4b41' }}>
                                &ldquo;{remarks}&rdquo;
                              </span>
                            )}
                          </div>
                        )
                      })}
                  </div>
                )}
              </div>

              {/* Issuance Action (Any Staff / Admin) */}
              {canIssueSelected && (
                <div
                  className="cd-section"
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    backgroundColor: '#f7f2ec',
                    border: '1px solid rgba(74, 46, 22, 0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <p className="cd-info-label" style={{ margin: 0 }}>Ready to Issue</p>
                    <p className="cd-card-meta" style={{ margin: '2px 0 0' }}>
                      {selectedIsHardCopy
                        ? 'Mark ready for collection so the student can generate a pickup OTP.'
                        : 'Generate and issue the official soft-copy PDF.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleIssueDocument}
                    disabled={actionBusy}
                    className="cd-btn cd-btn-primary"
                  >
                    <Send size={15} aria-hidden="true" />
                    {actionBusy
                      ? 'Processing…'
                      : selectedIsHardCopy
                      ? 'Mark Ready for Collection'
                      : 'Issue Soft Copy'}
                  </button>
                </div>
              )}

              {/* Issued Soft Copy Download */}
              {canDownloadSelectedPdf && (
                <div
                  className="cd-section"
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    backgroundColor: '#ecfdf3',
                    border: '1px solid rgba(22, 101, 52, 0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckCircle2 size={18} color="#166534" aria-hidden="true" />
                    <div>
                      <p className="cd-info-label" style={{ margin: 0, color: '#166534' }}>
                        Soft Copy Issued
                      </p>
                      <p className="cd-card-meta" style={{ margin: '2px 0 0' }}>
                        {selectedDocNumber ? `Doc No: ${selectedDocNumber}` : 'Ready to view or download.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={downloadBusy}
                    className="cd-btn cd-btn-primary"
                  >
                    <FileText size={15} aria-hidden="true" />
                    {downloadBusy ? 'Opening…' : 'Open / Download PDF'}
                  </button>
                </div>
              )}

              {/* Hard Copy Pickup OTP Verification (Any Staff / Admin) */}
              {canVerifySelectedOtp && (
                <form
                  onSubmit={handleVerifyOtp}
                  className="cd-section"
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: '#eff6ff',
                    border: '1px solid rgba(37, 99, 235, 0.22)',
                    display: 'grid',
                    gap: '10px',
                  }}
                >
                  <div>
                    <p className="cd-section-label" style={{ margin: 0 }}>
                      Verify Pickup OTP (Handover)
                    </p>
                    <p className="cd-card-meta" style={{ margin: '2px 0 0' }}>
                      Enter the 6-digit OTP shown on the student dashboard. You can verify using
                      the Document Number, Issued Document ID, or Application ID.
                    </p>
                  </div>

                  {identifierOptions.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {identifierOptions.map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setOtpIdentifier(opt.value)}
                          className={`cd-btn cd-btn-sm ${
                            otpIdentifier === opt.value ? 'cd-btn-primary' : 'cd-btn-secondary'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <label className="cd-field-label">Document No / Issued ID / App ID</label>
                      <input
                        type="text"
                        value={otpIdentifier}
                        onChange={(e) => setOtpIdentifier(e.target.value)}
                        placeholder="e.g. MS1234-2026-686701"
                        className="cd-input"
                        style={{ width: '100%', fontFamily: 'monospace' }}
                        required
                      />
                    </div>
                    <div>
                      <label className="cd-field-label">6-Digit Pickup OTP</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        className="cd-input"
                        style={{ width: '100%', letterSpacing: '0.2em', fontWeight: 700 }}
                        required
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="cd-btn cd-btn-primary"
                    >
                      <Check size={15} aria-hidden="true" />
                      {actionBusy ? 'Verifying…' : 'Verify OTP & Mark Collected'}
                    </button>
                  </div>
                </form>
              )}

              {/* History Timeline */}
              {appHistory.length > 0 && (
                <div className="cd-section">
                  <p className="cd-section-label" style={{ marginBottom: 8 }}>Activity History</p>
                  <div className="cd-detail-list">
                    {appHistory.map((log, idx) => {
                      const actor = getHistoryPersonName(log)
                      return (
                        <div
                          key={log._id || idx}
                          className="cd-detail-row"
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '12px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ display: 'grid', gap: '2px' }}>
                            <strong style={{ fontSize: '13px' }}>
                              {String(log.action || log.status || 'Update').replace(/_/g, ' ')}
                              {log.stageName ? ` — ${log.stageName}` : ''}
                            </strong>
                            <span className="cd-card-meta" style={{ margin: 0 }}>
                              {actor ? `By ${actor}` : ''}
                              {actor && log.remarks ? ' • ' : ''}
                              {log.remarks ? `"${log.remarks}"` : ''}
                            </span>
                          </div>
                          <span className="cd-card-meta" style={{ margin: 0, whiteSpace: 'nowrap' }}>
                            {formatDateTime(log.timestamp || log.createdAt)}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  disabled={actionBusy || downloadBusy}
                  className="cd-btn cd-btn-secondary"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

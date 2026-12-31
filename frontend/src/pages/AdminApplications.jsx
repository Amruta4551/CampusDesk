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

const getTaskActionPerson = (task) =>
  task?.approvedBy?.name ||
  task?.actionBy?.name ||
  task?.completedBy?.name ||
  task?.performedBy?.name ||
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
        { key: 'adm', label: 'Admin', subLabel: 'To issue', state: 'active', tooltip: 'Awaiting admin issuance' },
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
        key: 'rev',
        label: 'Review',
        subLabel: status === 'IN_PROGRESS' ? 'With now' : 'Pending',
        state: 'active',
        tooltip: 'Waiting for workflow assignment',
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
      label: 'Admin',
      subLabel: 'To issue',
      state: 'active',
      tooltip: 'All approvals done — awaiting admin issuance',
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
  const { showSuccess, showError } = useToast()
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
  const [appHistory, setAppHistory] = useState([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionMsg, setActionMsg] = useState('')
  const [actionTone, setActionTone] = useState('info')

  useEffect(() => {
    fetchApplications()
  }, [page, statusFilter])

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

      // Fetch tasks for applications missing populated tasks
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

      // Fetch approval history only for apps with passed/rejected stages lacking a person name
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
    if (!preserveMessage) setActionMsg('')
    setError('')
    try {
      const [app, tasks, history] = await Promise.all([
        api.getApplicationById(appId),
        api.getApplicationTasks(appId),
        api.getApplicationHistory(appId),
      ])
      setSelectedApp(app)
      setAppTasks(tasks)
      setAppHistory(history)
      setTasksByAppId(prev => ({ ...prev, [appId]: tasks }))
      setHistoryByAppId(prev => ({ ...prev, [appId]: history }))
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
    setActionBusy(true)
    setActionMsg('')
    try {
      if (selectedApp.deliveryMode === 'SOFT_COPY') {
        await api.issueSoftCopy(selectedApp._id)
        const msg = 'Soft-copy PDF generated and issued successfully.'
        setActionTone('success')
        setActionMsg(msg)
        showSuccess(msg)
      } else {
        await api.issueHardCopy(selectedApp._id)
        const msg = 'Marked ready for collection. Student can now generate pickup OTP.'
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

  const visibleApps = applications.filter(app => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return true
    const steps = buildProgressSteps(app, tasksByAppId[app._id], historyByAppId[app._id])
    const text = [
      app._id,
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
                Review student document requests, approval progress, and issue approved documents
              </p>
            </div>
            <span className="cd-banner-ring cd-banner-ring-lg" aria-hidden="true" />
            <span className="cd-banner-ring cd-banner-ring-sm" aria-hidden="true" />
          </section>

          <div className="cd-toolbar">
            <input
              type="search"
              placeholder="Filter by student name, PRN, document, or approver..."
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
                      {/* 1. Student name & document name only */}
                      <div
                        className="cd-card-info"
                        style={{ flex: '1 1 170px', minWidth: 0 }}
                      >
                        <h2 className="cd-card-title">
                          {app.student?.name || 'Student'}
                        </h2>
                        <p className="cd-card-meta">
                          {app.document?.name || 'Document'}
                        </p>
                      </div>

                      {/* 2. View Details button */}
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

                      {/* 3. Stepper progress bar showing under whom it passed / currently sits */}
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
            if (e.target === e.currentTarget) setSelectedApp(null)
          }}
        >
          <div className="cd-modal cd-modal-md">
            <div className="cd-modal-header">
              <div className="cd-modal-title-wrap">
                <span className="cd-card-icon">
                  <FileText size={19} />
                </span>
                <div>
                  <h2 className="cd-modal-title">{selectedApp.document?.name}</h2>
                  <p className="cd-modal-subtitle">
                    Application ID: {selectedApp._id} • {selectedApp.deliveryMode?.replace('_', ' ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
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
                  <p className="cd-info-value">{selectedApp.student?.departmentId?.name || '—'}</p>
                </div>
                <div>
                  <p className="cd-info-label">Status</p>
                  <span className={`cd-badge ${statusBadgeClass(selectedApp.status)}`}>
                    {selectedApp.status?.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="cd-section">
                <p className="cd-section-label" style={{ marginBottom: 8 }}>Submitted Form Data</p>
                {selectedApp.formData && Object.keys(selectedApp.formData).length > 0 ? (
                  <div className="cd-detail-list">
                    {Object.entries(selectedApp.formData).map(([key, val]) => (
                      <div key={key} className="cd-detail-row">
                        <span style={{ fontWeight: 600, color: '#6b574e' }}>{key}</span>
                        <span style={{ textAlign: 'right', color: '#2c1e18' }}>
                          {val && typeof val === 'object' && val.url ? (
                            <a
                              href={val.url}
                              target="_blank"
                              rel="noreferrer"
                              className="cd-link"
                            >
                              {val.originalName || 'View File'}
                            </a>
                          ) : (
                            String(val ?? '—')
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: 13.5, color: '#6f5a4f', margin: 0 }}>
                    No form data submitted.
                  </p>
                )}
              </div>

              <div className="cd-section">
                <p className="cd-section-label" style={{ marginBottom: 8 }}>Approval Stages</p>
                {appTasks.length > 0 ? (
                  <div className="cd-detail-list">
                    {appTasks.map(task => (
                      <div key={task._id} className="cd-detail-row">
                        <div>
                          <span className="cd-code-chip" style={{ marginRight: 8 }}>
                            Stage {task.stageNumber}
                          </span>
                          <strong>{task.stageName}</strong>
                          {task.designation && (
                            <span style={{ fontSize: 12, color: '#7a685f', marginLeft: 8 }}>
                              ({formatRoleLabel(task.designation)})
                            </span>
                          )}
                        </div>
                        <span className={`cd-badge ${statusBadgeClass(task.status)}`}>
                          {task.status}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: 13.5, color: '#6f5a4f', margin: 0 }}>
                    No workflow stages.
                  </p>
                )}
              </div>

              {appHistory.length > 0 && (
                <div className="cd-section">
                  <p className="cd-section-label" style={{ marginBottom: 8 }}>Approval History</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {appHistory.map(log => (
                      <div key={log._id} className="cd-history-item">
                        {log.action === 'APPROVED' ? (
                          <CheckCircle2 size={16} style={{ color: '#047857', marginTop: 1, flexShrink: 0 }} />
                        ) : (
                          <Clock size={16} style={{ color: '#6b574e', marginTop: 1, flexShrink: 0 }} />
                        )}
                        <div>
                          <p style={{ margin: 0, fontWeight: 700, color: '#2c1e18' }}>
                            {log.stageName} — {log.action} by {log.performedBy?.name || 'Staff'}
                          </p>
                          {log.remarks && (
                            <p style={{ margin: '2px 0 0', color: '#5b463b' }}>
                              Remarks: {log.remarks}
                            </p>
                          )}
                          {log.timestamp && (
                            <p style={{ margin: '2px 0 0', color: '#7d675b', fontSize: 11.5 }}>
                              {new Date(log.timestamp).toLocaleString('en-IN')}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="cd-modal-footer">
              {selectedApp.status === 'APPROVED' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleIssueDocument}
                  className="cd-btn cd-btn-success"
                >
                  <Send size={15} />
                  {actionBusy
                    ? 'Processing...'
                    : selectedApp.deliveryMode === 'SOFT_COPY'
                    ? 'Generate & Issue Soft Copy'
                    : 'Mark Hard Copy Ready'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="cd-btn cd-btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

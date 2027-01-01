import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, X, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react'
import api from '../api'
import OfficeHeader from '../components/OfficeHeader'
import { useToast } from '../components/Toast'
import './adminPages.css'

const STUDENT_PROFILE_KEYS = [
  'name',
  'phone',
  'prn',
  'departmentId',
  'currentYear',
  'admissionYear',
  'passoutYear',
  'email',
]

const designationValue = d => (typeof d === 'object' ? d.value ?? d.name ?? '' : String(d))
const designationLabel = d =>
  typeof d === 'object' && d.label
    ? d.label
    : String(designationValue(d))
        .toLowerCase()
        .split(/[_\s]+/)
        .map(w => (w ? w[0].toUpperCase() + w.slice(1) : ''))
        .join(' ')

const toFieldKey = label =>
  label
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) =>
      idx === 0
        ? word.toLowerCase()
        : word[0].toUpperCase() + word.slice(1).toLowerCase()
    )
    .join('')

const makeEmptyField = (defaultFieldTypeId = '') => ({
  label: '',
  fieldKey: '',
  keyEdited: false,
  fieldType: defaultFieldTypeId,
  source: 'manual',
  sourceKey: '',
  optionsText: '',
  required: true,
})

const makeEmptyStage = (defaultDesignation = '') => ({
  stageName: '',
  approverRole: 'staff',
  designation: defaultDesignation,
  departmentScope: 'studentDepartment',
  department: '',
})

const formatDeliveryMode = mode =>
  mode === 'HARD_COPY' ? 'Hard Copy' : 'Soft Copy'

const formatDepartmentScope = (stage, departments = []) => {
  if (stage?.departmentScope !== 'specificDepartment') {
    return "Student's Department"
  }
  const deptRef = stage?.department
  if (typeof deptRef === 'object' && deptRef?.name) return deptRef.name
  const matched = departments.find(d => (d._id || d.id) === deptRef)
  return matched?.name || 'Specific Department'
}

export default function AdminDocuments({ user }) {
  const navigate = useNavigate()
  const { showSuccess, showError, showWarning } = useToast()

  const [documents, setDocuments] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [togglingMap, setTogglingMap] = useState({})

  // Reference options from backend
  const [fieldTypes, setFieldTypes] = useState([])
  const [departments, setDepartments] = useState([])
  const [designations, setDesignations] = useState([])
  const [optionsLoading, setOptionsLoading] = useState(false)
  const [optionsError, setOptionsError] = useState('')

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [form, setForm] = useState({
    name: '',
    code: '',
    description: '',
    deliveryMode: 'SOFT_COPY',
    formFields: [],
    approvalWorkflow: [],
  })
  const initialFormSnapshotRef = useRef('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  // View / Open document modal state
  const [selectedDoc, setSelectedDoc] = useState(null)
  const [openingDoc, setOpeningDoc] = useState(false)

  // Custom confirmation popup state:
  // { kind: 'status', doc, nextActive } | { kind: 'discard' }
  const [confirmState, setConfirmState] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  useEffect(() => {
    fetchDocuments()
  }, [])

  // Close topmost modal on Escape key
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      if (confirmState) {
        if (!confirmBusy) setConfirmState(null)
      } else if (selectedDoc) {
        setSelectedDoc(null)
      } else if (showCreateModal && !submitting) {
        requestCloseCreateModal()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [confirmState, confirmBusy, selectedDoc, showCreateModal, submitting, form, optionsLoading, optionsError])

  const fetchDocuments = async (query = '', mode = 'initial') => {
    setLoading(true)
    setError('')
    try {
      const res = await api.getDocuments({ search: query })
      const list = res.documents || []
      setDocuments(list)
      setAppliedSearch(query)

      if (mode === 'search') {
        if (list.length === 0) {
          showWarning(`No documents found matching "${query}".`)
        }
      } else if (mode === 'clear') {
        showSuccess('Search cleared. Showing all documents.')
      }
    } catch (err) {
      const msg = err.message || 'Failed to load documents. Please try again.'
      setError(msg)
      showError(msg)
    } finally {
      setLoading(false)
    }
  }

  const requestToggleStatus = (doc, e) => {
    e.stopPropagation()
    const docId = doc._id || doc.id
    if (!docId || togglingMap[docId]) return
    const nextActive = !(doc.isActive !== false)
    setConfirmState({ kind: 'status', doc, nextActive })
  }

  const executeConfirmAction = async () => {
    if (!confirmState) return

    if (confirmState.kind === 'discard') {
      setConfirmState(null)
      setShowCreateModal(false)
      setFormError('')
      return
    }

    const { doc, nextActive } = confirmState
    const docId = doc._id || doc.id
    if (!docId) return

    setConfirmBusy(true)
    setTogglingMap(prev => ({ ...prev, [docId]: true }))
    setError('')
    try {
      await api.setDocumentStatus(docId, nextActive)
      setDocuments(prev =>
        prev.map(item =>
          (item._id || item.id) === docId
            ? { ...item, isActive: nextActive }
            : item
        )
      )
      setSelectedDoc(prev =>
        prev && (prev._id || prev.id) === docId
          ? { ...prev, isActive: nextActive }
          : prev
      )
      setConfirmState(null)
      showSuccess(
        nextActive
          ? `"${doc.name}" is now active. Students can apply for it again.`
          : `"${doc.name}" has been deactivated. Students can no longer apply for it.`
      )
    } catch (err) {
      const msg =
        err.message ||
        (nextActive
          ? `Failed to activate "${doc.name}". Please try again.`
          : `Failed to deactivate "${doc.name}". Please try again.`)
      setConfirmState(null)
      setError(msg)
      showError(msg)
    } finally {
      setConfirmBusy(false)
      setTogglingMap(prev => {
        const next = { ...prev }
        delete next[docId]
        return next
      })
    }
  }

  const openCreateModal = async () => {
    setFormError('')
    setOptionsError('')
    setShowCreateModal(true)
    setOptionsLoading(true)

    try {
      const [deptRes, ftList] = await Promise.all([
        api.getDepartments(),
        api.getFieldTypes(),
      ])

      const loadedDepts = deptRes.departments || []
      const loadedDesigs = deptRes.designations || []
      const loadedFTs = ftList || []

      setDepartments(loadedDepts)
      setDesignations(loadedDesigs)
      setFieldTypes(loadedFTs)

      if (loadedFTs.length === 0 || loadedDesigs.length === 0) {
        const msg = 'Required field types or designations are not configured yet.'
        setOptionsError(msg)
        showWarning(msg)
        return
      }

      const defaultFT = loadedFTs[0]?._id || ''

      const initialForm = {
        name: '',
        code: '',
        description: '',
        deliveryMode: 'SOFT_COPY',
        formFields: [makeEmptyField(defaultFT)],
        approvalWorkflow: [],
      }
      setForm(initialForm)
      initialFormSnapshotRef.current = JSON.stringify(initialForm)
    } catch (err) {
      const msg = err.message || 'Could not load field types or departments. Please try again.'
      setOptionsError(msg)
      showError(msg)
    } finally {
      setOptionsLoading(false)
    }
  }

  const requestCloseCreateModal = () => {
    if (submitting) return
    const hasUnsavedChanges =
      !optionsLoading &&
      !optionsError &&
      initialFormSnapshotRef.current &&
      JSON.stringify(form) !== initialFormSnapshotRef.current

    if (hasUnsavedChanges) {
      setConfirmState({ kind: 'discard' })
      return
    }
    setShowCreateModal(false)
    setFormError('')
  }

  const handleSearch = (e) => {
    e.preventDefault()
    const query = searchTerm.trim()
    if (!query && !appliedSearch) {
      showWarning('Enter a document name, code, or description to search.')
      return
    }
    fetchDocuments(query, query ? 'search' : 'clear')
  }

  const handleClearSearch = () => {
    setSearchTerm('')
    fetchDocuments('', 'clear')
  }

  const handleOpenDocument = async (id) => {
    if (!id) return
    setOpeningDoc(true)
    setError('')
    try {
      const doc = await api.getDocument(id)
      setSelectedDoc(doc)
    } catch (err) {
      const msg = err.message || 'Failed to load document details. Please try again.'
      setError(msg)
      showError(msg)
    } finally {
      setOpeningDoc(false)
    }
  }

  // ── formFields handlers ──
  const handleAddField = () => {
    const defaultFT = fieldTypes[0]?._id || ''
    setForm(prev => ({
      ...prev,
      formFields: [...prev.formFields, makeEmptyField(defaultFT)],
    }))
  }

  const handleRemoveField = (index) => {
    setForm(prev => ({
      ...prev,
      formFields: prev.formFields.filter((_, i) => i !== index),
    }))
  }

  const handleFieldChange = (index, key, value) => {
    setFormError('')
    setForm(prev => {
      const updated = [...prev.formFields]
      const current = { ...updated[index], [key]: value }

      if (key === 'label' && !current.keyEdited) {
        current.fieldKey = toFieldKey(value)
      }
      if (key === 'fieldKey') {
        current.keyEdited = true
      }
      if (key === 'source' && value === 'manual') {
        current.sourceKey = ''
      }

      updated[index] = current
      return { ...prev, formFields: updated }
    })
  }

  // ── approvalWorkflow handlers ──
  const handleAddStage = () => {
    const defaultDesig = designations[0] ? designationValue(designations[0]) : ''
    setFormError('')
    setForm(prev => ({
      ...prev,
      approvalWorkflow: [...prev.approvalWorkflow, makeEmptyStage(defaultDesig)],
    }))
  }

  const handleRemoveStage = (index) => {
    setFormError('')
    setForm(prev => ({
      ...prev,
      approvalWorkflow: prev.approvalWorkflow.filter((_, i) => i !== index),
    }))
  }

  const handleStageChange = (index, key, value) => {
    setFormError('')
    setForm(prev => {
      const updated = [...prev.approvalWorkflow]
      const current = { ...updated[index], [key]: value }

      if (key === 'approverRole' && value === 'admin') {
        current.designation = ''
      } else if (key === 'approverRole' && value === 'staff' && !current.designation) {
        current.designation = designations[0] ? designationValue(designations[0]) : ''
      }
      if (key === 'departmentScope' && value !== 'specificDepartment') {
        current.department = ''
      }

      updated[index] = current
      return { ...prev, approvalWorkflow: updated }
    })
  }

  const failValidation = (message) => {
    setFormError(message)
    showWarning(message)
  }

  const handleCreateSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    const cleanName = form.name.trim()
    const cleanCode = form.code.trim().toUpperCase()

    if (!cleanName || !cleanCode) {
      failValidation('Please enter both a document name and code.')
      return
    }

    const fieldTypeMap = new Map(fieldTypes.map(ft => [ft._id, ft]))
    const seenKeys = new Set()
    const formFieldsPayload = []

    for (let i = 0; i < form.formFields.length; i += 1) {
      const f = form.formFields[i]
      const hasAnyInput = f.label.trim() || f.fieldKey.trim() || f.optionsText.trim()
      if (!hasAnyInput) continue

      const label = f.label.trim()
      const fieldKey = (f.fieldKey || toFieldKey(f.label)).trim()

      if (!label || !fieldKey || !f.fieldType) {
        failValidation(`Please complete label, key, and field type for form field #${i + 1}.`)
        return
      }
      if (seenKeys.has(fieldKey)) {
        failValidation(`Duplicate field key "${fieldKey}". Each form field must have a unique key.`)
        return
      }
      seenKeys.add(fieldKey)

      if (f.source === 'studentProfile' && !f.sourceKey) {
        failValidation(`Please select a student profile field for "${label}".`)
        return
      }

      const ft = fieldTypeMap.get(f.fieldType)
      const options =
        ft?.inputType === 'select'
          ? f.optionsText
              .split(',')
              .map(o => o.trim())
              .filter(Boolean)
          : []

      if (ft?.inputType === 'select' && options.length === 0) {
        failValidation(`Please enter at least one option for dropdown field "${label}".`)
        return
      }

      formFieldsPayload.push({
        fieldKey,
        label,
        fieldType: f.fieldType,
        required: Boolean(f.required),
        source: f.source,
        ...(f.source === 'studentProfile' && { sourceKey: f.sourceKey }),
        ...(options.length > 0 && { options }),
      })
    }

    // approvalWorkflow may be empty ([]) for direct-apply documents (e.g. ready hard-copy marksheets)
    const approvalWorkflowPayload = []
    for (let idx = 0; idx < form.approvalWorkflow.length; idx += 1) {
      const stage = form.approvalWorkflow[idx]
      const stageName = stage.stageName.trim()
      if (!stageName) {
        failValidation(`Please enter a name for approval stage #${idx + 1}.`)
        return
      }
      if (stage.approverRole === 'staff' && !stage.designation) {
        failValidation(`Please select a staff designation for "${stageName}".`)
        return
      }
      if (stage.departmentScope === 'specificDepartment' && !stage.department) {
        failValidation(`Please select a department for "${stageName}".`)
        return
      }
      approvalWorkflowPayload.push({
        stageNumber: idx + 1,
        stageName,
        approverRole: stage.approverRole,
        ...(stage.approverRole === 'staff' && { designation: stage.designation }),
        departmentScope: stage.departmentScope,
        ...(stage.departmentScope === 'specificDepartment' && { department: stage.department }),
      })
    }

    setSubmitting(true)
    try {
      await api.createDocument({
        name: cleanName,
        code: cleanCode,
        description: form.description.trim(),
        deliveryMode: form.deliveryMode,
        formFields: formFieldsPayload,
        approvalWorkflow: approvalWorkflowPayload,
      })
      setShowCreateModal(false)
      setFormError('')
      showSuccess(`Document "${cleanName}" (${cleanCode}) created successfully.`)
      fetchDocuments(appliedSearch)
    } catch (err) {
      const msg = err.message || 'Failed to create document. Please try again.'
      setFormError(msg)
      showError(msg)
    } finally {
      setSubmitting(false)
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
              <h1 className="cd-banner-title">Documents</h1>
              <p className="cd-banner-subtitle">
                Manage documents, required fields, and approval workflows
              </p>
            </div>
            <span className="cd-banner-ring cd-banner-ring-lg" aria-hidden="true" />
            <span className="cd-banner-ring cd-banner-ring-sm" aria-hidden="true" />
          </section>

          <form onSubmit={handleSearch} className="cd-toolbar">
            <input
              type="search"
              placeholder="Search by name, code, or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="cd-input cd-search-input"
              aria-label="Search documents"
            />
            <div className="cd-toolbar-actions">
              <button type="submit" className="cd-btn cd-btn-secondary">
                Search
              </button>
              {appliedSearch && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="cd-btn cd-btn-secondary"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={openCreateModal}
                className="cd-btn cd-btn-primary"
              >
                <Plus size={15} aria-hidden="true" />
                Add Document
              </button>
            </div>
          </form>

          {error && (
            <div className="cd-alert cd-alert-error" role="alert">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => fetchDocuments(appliedSearch)}
                className="cd-btn cd-btn-secondary cd-btn-sm"
              >
                Retry
              </button>
            </div>
          )}

          <div className="cd-list">
            {loading ? (
              <div className="cd-state-card" role="status">Loading documents...</div>
            ) : documents.length === 0 ? (
              <div className="cd-state-card">
                No documents found. Click <strong>Add Document</strong> to create one.
              </div>
            ) : (
              documents.map((doc) => {
                const docId = doc._id || doc.id
                const isActive = doc.isActive !== false
                const isToggling = Boolean(togglingMap[docId])
                return (
                  <article
                    key={docId}
                    onClick={() => handleOpenDocument(docId)}
                    className="cd-card cd-card-interactive"
                  >
                    <div className="cd-card-row">
                      <div className="cd-card-info">
                        <h2 className="cd-card-title">{doc.name}</h2>
                      </div>

                      <div className="cd-card-actions">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleOpenDocument(docId)
                          }}
                          className="cd-btn cd-btn-secondary cd-btn-sm"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={(e) => requestToggleStatus(doc, e)}
                          className="cd-btn cd-btn-primary cd-btn-sm"
                        >
                          {isToggling ? 'Please wait…' : isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <span
                          className={`cd-badge ${
                            isActive ? 'cd-badge-success' : 'cd-badge-neutral'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </div>
      </main>

      {openingDoc && (
        <div className="cd-loading-overlay">
          <div className="cd-loading-pill" role="status">Opening document...</div>
        </div>
      )}

      {/* MODAL 1: Create Document */}
      {showCreateModal && (
        <div
          className="cd-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Create Document"
          onClick={(e) => {
            if (e.target === e.currentTarget) requestCloseCreateModal()
          }}
        >
          <div className="cd-modal cd-modal-lg">
            <div className="cd-modal-header">
              <div>
                <h2 className="cd-modal-title">Create Document</h2>
                <p className="cd-modal-subtitle">
                  Configure form fields and the optional sequential approval workflow
                </p>
              </div>
              <button
                type="button"
                onClick={requestCloseCreateModal}
                className="cd-icon-btn"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form
              id="create-document-form"
              onSubmit={handleCreateSubmit}
              className="cd-modal-body"
              noValidate
            >
              {optionsLoading ? (
                <div className="cd-state-card" role="status">
                  Loading field types and departments...
                </div>
              ) : optionsError ? (
                <div className="cd-alert cd-alert-error" role="alert">
                  <span>{optionsError}</span>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="cd-btn cd-btn-secondary cd-btn-sm"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <>
                  {formError && (
                    <div className="cd-alert cd-alert-error" role="alert">
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="cd-section cd-grid-3">
                    <div>
                      <label className="cd-field-label">Document Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Bonafide Certificate"
                        value={form.name}
                        onChange={(e) => {
                          setFormError('')
                          setForm({ ...form, name: e.target.value })
                        }}
                        className="cd-input"
                        style={{ width: '100%' }}
                      />
                    </div>
                    <div>
                      <label className="cd-field-label">Document Code *</label>
                      <input
                        type="text"
                        placeholder="e.g. BONAFIDE"
                        value={form.code}
                        onChange={(e) => {
                          setFormError('')
                          setForm({ ...form, code: e.target.value })
                        }}
                        className="cd-input"
                        style={{ width: '100%' }}
                      />
                    </div>
                    <div>
                      <label className="cd-field-label">Delivery Mode</label>
                      <select
                        value={form.deliveryMode}
                        onChange={(e) => setForm({ ...form, deliveryMode: e.target.value })}
                        className="cd-select"
                        style={{ width: '100%' }}
                      >
                        <option value="SOFT_COPY">Soft Copy</option>
                        <option value="HARD_COPY">Hard Copy</option>
                      </select>
                    </div>
                  </div>

                  <div className="cd-section">
                    <label className="cd-field-label">Description</label>
                    <input
                      type="text"
                      placeholder="Short description of this document"
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      className="cd-input"
                      style={{ width: '100%' }}
                    />
                  </div>

                  {/* Form Fields Builder */}
                  <div className="cd-section">
                    <div className="cd-section-head">
                      <h3 className="cd-section-label">Form Fields</h3>
                      <button
                        type="button"
                        onClick={handleAddField}
                        className="cd-btn cd-btn-soft"
                      >
                        <Plus size={13} />
                        Add Field
                      </button>
                    </div>

                    <div className="cd-builder-box">
                      {form.formFields.length === 0 ? (
                        <p style={{ margin: 0, fontSize: 13, color: '#6f5a4f', textAlign: 'center', padding: '10px 0' }}>
                          No fields added yet. Click &ldquo;Add Field&rdquo; to add student input fields.
                        </p>
                      ) : (
                        form.formFields.map((field, idx) => {
                          const selectedFT = fieldTypes.find(ft => ft._id === field.fieldType)
                          return (
                            <div key={idx} className="cd-builder-item">
                              <div className="cd-grid-field">
                                <input
                                  type="text"
                                  placeholder="Label (e.g. Purpose)"
                                  value={field.label}
                                  onChange={(e) => handleFieldChange(idx, 'label', e.target.value)}
                                  className="cd-input"
                                />
                                <input
                                  type="text"
                                  placeholder="Key (e.g. purpose)"
                                  value={field.fieldKey}
                                  onChange={(e) => handleFieldChange(idx, 'fieldKey', e.target.value)}
                                  className="cd-input"
                                />
                                <select
                                  value={field.fieldType}
                                  onChange={(e) => handleFieldChange(idx, 'fieldType', e.target.value)}
                                  className="cd-select"
                                >
                                  <option value="">Select type…</option>
                                  {fieldTypes.map(ft => (
                                    <option key={ft._id} value={ft._id}>
                                      {ft.name} ({ft.inputType})
                                    </option>
                                  ))}
                                </select>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  <label className="cd-checkbox-label">
                                    <input
                                      type="checkbox"
                                      checked={field.required}
                                      onChange={(e) => handleFieldChange(idx, 'required', e.target.checked)}
                                    />
                                    Required
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveField(idx)}
                                    className="cd-icon-btn cd-icon-btn-danger"
                                    title="Remove field"
                                    aria-label="Remove field"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </div>

                              <div className="cd-grid-2">
                                <select
                                  value={field.source}
                                  onChange={(e) => handleFieldChange(idx, 'source', e.target.value)}
                                  className="cd-select"
                                >
                                  <option value="manual">Source: Manual input</option>
                                  <option value="studentProfile">Source: Auto-fill from Student Profile</option>
                                </select>

                                {field.source === 'studentProfile' && (
                                  <select
                                    value={field.sourceKey}
                                    onChange={(e) => handleFieldChange(idx, 'sourceKey', e.target.value)}
                                    className="cd-select"
                                  >
                                    <option value="">Select profile field…</option>
                                    {STUDENT_PROFILE_KEYS.map(k => (
                                      <option key={k} value={k}>{k}</option>
                                    ))}
                                  </select>
                                )}

                                {selectedFT?.inputType === 'select' && (
                                  <input
                                    type="text"
                                    placeholder="Options (comma-separated, e.g. Scholarship, Passport)"
                                    value={field.optionsText}
                                    onChange={(e) => handleFieldChange(idx, 'optionsText', e.target.value)}
                                    className="cd-input"
                                    style={{ gridColumn: '1 / -1' }}
                                  />
                                )}
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>

                  {/* Approval Workflow Builder (Optional) */}
                  <div className="cd-section">
                    <div className="cd-section-head">
                      <h3 className="cd-section-label">Approval Workflow (optional, in order)</h3>
                      <button
                        type="button"
                        onClick={handleAddStage}
                        className="cd-btn cd-btn-soft"
                      >
                        <Plus size={13} />
                        Add Stage
                      </button>
                    </div>

                    <div className="cd-builder-box">
                      {form.approvalWorkflow.length === 0 ? (
                        <p style={{ margin: 0, fontSize: 13, color: '#6f5a4f', textAlign: 'center', padding: '10px 0' }}>
                          No approval stages added. Students can apply directly without an approval workflow (for example, ready hard-copy marksheets for pickup OTP). Click &ldquo;Add Stage&rdquo; if approvals are needed.
                        </p>
                      ) : (
                        form.approvalWorkflow.map((stage, idx) => (
                          <div key={idx} className="cd-builder-item">
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span className="cd-code-chip">Stage {idx + 1}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveStage(idx)}
                                className="cd-icon-btn cd-icon-btn-danger"
                                title="Remove stage"
                                aria-label="Remove stage"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>

                            <div className="cd-grid-2">
                              <input
                                type="text"
                                placeholder="Stage name (e.g. Department Verification)"
                                value={stage.stageName}
                                onChange={(e) => handleStageChange(idx, 'stageName', e.target.value)}
                                className="cd-input"
                              />
                              <select
                                value={stage.approverRole}
                                onChange={(e) => handleStageChange(idx, 'approverRole', e.target.value)}
                                className="cd-select"
                              >
                                <option value="staff">Approver Role: Staff</option>
                                <option value="admin">Approver Role: Admin</option>
                              </select>

                              {stage.approverRole === 'staff' && (
                                <select
                                  value={stage.designation}
                                  onChange={(e) => handleStageChange(idx, 'designation', e.target.value)}
                                  className="cd-select"
                                >
                                  <option value="">Select designation…</option>
                                  {designations.map(d => {
                                    const val = designationValue(d)
                                    return (
                                      <option key={val} value={val}>
                                        {designationLabel(d)}
                                      </option>
                                    )
                                  })}
                                </select>
                              )}

                              <select
                                value={stage.departmentScope}
                                onChange={(e) => handleStageChange(idx, 'departmentScope', e.target.value)}
                                className="cd-select"
                              >
                                <option value="studentDepartment">Scope: Student&apos;s Department</option>
                                <option value="specificDepartment">Scope: Specific Department</option>
                              </select>

                              {stage.departmentScope === 'specificDepartment' && (
                                <select
                                  value={stage.department}
                                  onChange={(e) => handleStageChange(idx, 'department', e.target.value)}
                                  className="cd-select"
                                  style={{ gridColumn: '1 / -1' }}
                                >
                                  <option value="">Select department…</option>
                                  {departments.map(dept => (
                                    <option key={dept._id || dept.id} value={dept._id || dept.id}>
                                      {dept.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </form>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
                padding: '14px 20px',
                borderTop: '1px solid rgba(111, 90, 79, 0.16)',
              }}
            >
              <button
                type="button"
                onClick={requestCloseCreateModal}
                disabled={submitting}
                className="cd-btn cd-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="create-document-form"
                disabled={submitting || optionsLoading || Boolean(optionsError)}
                className="cd-btn cd-btn-primary"
              >
                {submitting ? 'Creating…' : 'Create Document'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: View Document Details */}
      {selectedDoc && (
        <div
          className="cd-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selectedDoc.name || 'Document Details'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedDoc(null)
          }}
        >
          <div className="cd-modal cd-modal-lg">
            <div className="cd-modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h2 className="cd-modal-title">{selectedDoc.name}</h2>
                  <span
                    className={`cd-badge ${
                      selectedDoc.isActive !== false ? 'cd-badge-success' : 'cd-badge-neutral'
                    }`}
                  >
                    {selectedDoc.isActive !== false ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="cd-modal-subtitle">
                  {selectedDoc.code ? `${selectedDoc.code} • ` : ''}
                  {formatDeliveryMode(selectedDoc.deliveryMode)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                className="cd-icon-btn"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="cd-modal-body">
              {selectedDoc.description && (
                <div className="cd-section">
                  <h3 className="cd-section-label">Description</h3>
                  <p style={{ margin: '6px 0 0', fontSize: 14, color: '#4a382e' }}>
                    {selectedDoc.description}
                  </p>
                </div>
              )}

              <div className="cd-section">
                <h3 className="cd-section-label">Form Fields</h3>
                <div className="cd-builder-box">
                  {!Array.isArray(selectedDoc.formFields) || selectedDoc.formFields.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 13, color: '#6f5a4f', textAlign: 'center', padding: '10px 0' }}>
                      No custom form fields configured.
                    </p>
                  ) : (
                    selectedDoc.formFields.map((field, idx) => (
                      <div key={field.fieldKey || idx} className="cd-builder-item">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 14 }}>
                            {field.label}
                            {field.required ? ' *' : ''}
                          </strong>
                          <span className="cd-code-chip">{field.fieldKey}</span>
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#6f5a4f' }}>
                          Type: {field.fieldType?.name || field.fieldType?.inputType || 'Field'} •{' '}
                          Source:{' '}
                          {field.source === 'studentProfile'
                            ? `Student Profile (${field.sourceKey || '—'})`
                            : 'Manual input'}
                          {Array.isArray(field.options) && field.options.length > 0
                            ? ` • Options: ${field.options.join(', ')}`
                            : ''}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="cd-section">
                <h3 className="cd-section-label">Approval Workflow</h3>
                <div className="cd-builder-box">
                  {!Array.isArray(selectedDoc.approvalWorkflow) ||
                  selectedDoc.approvalWorkflow.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 13, color: '#6f5a4f', textAlign: 'center', padding: '10px 0' }}>
                      No approval workflow — direct application (no approval stages required).
                    </p>
                  ) : (
                    selectedDoc.approvalWorkflow.map((stage, idx) => (
                      <div key={stage._id || idx} className="cd-builder-item">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="cd-code-chip">Stage {stage.stageNumber || idx + 1}</span>
                          <strong style={{ fontSize: 14 }}>{stage.stageName}</strong>
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#6f5a4f' }}>
                          Approver: {stage.approverRole === 'admin' ? 'Admin' : `Staff (${designationLabel(stage.designation || 'Staff')})`} •{' '}
                          Scope: {formatDepartmentScope(stage, departments)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                padding: '14px 20px',
                borderTop: '1px solid rgba(111, 90, 79, 0.16)',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                disabled={Boolean(togglingMap[selectedDoc._id || selectedDoc.id])}
                onClick={(e) => requestToggleStatus(selectedDoc, e)}
                className="cd-btn cd-btn-secondary"
              >
                {selectedDoc.isActive !== false ? 'Deactivate' : 'Activate'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                className="cd-btn cd-btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Confirm Status Change / Discard Unsaved Changes */}
      {confirmState && (
        <div
          className="cd-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={confirmState.kind === 'discard' ? 'Discard changes' : 'Confirm status change'}
          onClick={(e) => {
            if (e.target === e.currentTarget && !confirmBusy) setConfirmState(null)
          }}
        >
          <div className="cd-modal" style={{ maxWidth: 440 }}>
            <div className="cd-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {confirmState.kind === 'discard' || !confirmState.nextActive ? (
                  <AlertTriangle size={20} color="#b45309" aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={20} color="#15803d" aria-hidden="true" />
                )}
                <h2 className="cd-modal-title">
                  {confirmState.kind === 'discard'
                    ? 'Discard unsaved changes?'
                    : confirmState.nextActive
                    ? 'Activate Document?'
                    : 'Deactivate Document?'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!confirmBusy) setConfirmState(null)
                }}
                className="cd-icon-btn"
                aria-label="Close modal"
                disabled={confirmBusy}
              >
                <X size={18} />
              </button>
            </div>

            <div className="cd-modal-body">
              <p style={{ margin: 0, fontSize: 14, color: '#4a382e' }}>
                {confirmState.kind === 'discard'
                  ? 'You have unsaved changes in this document form. Closing now will discard them.'
                  : confirmState.nextActive
                  ? `Make "${confirmState.doc.name}" active so students can apply for it again?`
                  : `Deactivate "${confirmState.doc.name}"? Students will no longer be able to apply for it.`}
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
                padding: '14px 20px',
                borderTop: '1px solid rgba(111, 90, 79, 0.16)',
              }}
            >
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                disabled={confirmBusy}
                className="cd-btn cd-btn-secondary"
              >
                {confirmState.kind === 'discard' ? 'Keep Editing' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={executeConfirmAction}
                disabled={confirmBusy}
                className="cd-btn cd-btn-primary"
              >
                {confirmBusy
                  ? 'Please wait…'
                  : confirmState.kind === 'discard'
                  ? 'Discard'
                  : confirmState.nextActive
                  ? 'Activate'
                  : 'Deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

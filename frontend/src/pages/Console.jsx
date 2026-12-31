// Student dashboard and office console share one screen, switched by role.
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Bell, Building2, FileText, GraduationCap, IdCard, Receipt, ClipboardCheck, Check, Clock, Activity, PackageCheck, CircleCheck, CircleX, Plus, ChevronDown, Pencil, Inbox, Sun, Search, KeyRound, Users, Copy } from 'lucide-react'
import api from '../api'
import { Header, Modal, Form, useAsync } from '../components/ui'
import OfficeHeader from '../components/OfficeHeader'
import { useToast } from '../components/Toast'
import RequestCard, { status } from '../components/RequestCard'
import OtpBoxes from '../components/OtpBoxes'
import './student.css'

const icons = [FileText, GraduationCap, IdCard, Receipt, ClipboardCheck]
const isProfileId = value => /^[a-f\d]{24}$/i.test(value)
const getProfileTotal = (pagination, fallback) => {
  const total = Number(pagination?.total ?? pagination?.totalRecords ?? pagination?.totalCount ?? pagination?.totalItems ?? fallback)
  return Number.isFinite(total) ? total : fallback
}
const designationValue = designation => designation?.value ?? designation
const designationLabel = designation => designation?.label ??
  String(designationValue(designation)).toLowerCase().split(/[_\s]+/)
    .map(word => word ? `${word[0].toUpperCase()}${word.slice(1)}` : '')
    .join(' ')
const omittedSearchKeys = new Set(['__v', 'password', 'passwordHash', 'resetToken', 'refreshToken'])

function normalizePhone(value) {
  const raw = String(value).trim()
  const digits = raw.replace(/\D/g, '')
  const hasIndiaPrefix = /^\+91/.test(raw) || (digits.length === 12 && digits.startsWith('91'))
  return hasIndiaPrefix && digits.startsWith('91') ? digits.slice(2) : digits
}

function formatSearchDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function profileSearchValues(record) {
  const values = []
  const compactValues = []
  const phones = []
  function collect(value, key = '') {
    if (value === null || value === undefined) return
    if (Array.isArray(value)) {
      value.forEach(item => collect(item, key))
      return
    }
    if (value instanceof Date) {
      values.push(value.toISOString(), formatSearchDate(value))
      return
    }
    if (typeof value === 'object') {
      Object.entries(value).forEach(([childKey, childValue]) => {
        if (!omittedSearchKeys.has(childKey) && !childKey.startsWith('__')) collect(childValue, childKey)
      })
      return
    }
    const text = String(value).trim()
    if (!text) return
    values.push(text)
    compactValues.push(text.toLowerCase().replace(/[^a-z\d]/g, ''))
    if (/phone|mobile|telephone/i.test(key)) phones.push(normalizePhone(text))
    if (/date|at$/i.test(key)) {
      const formatted = formatSearchDate(value)
      if (formatted) values.push(formatted)
    }
    if (key === 'designation') values.push(designationLabel(value))
    if (key === 'isActive' && typeof value === 'boolean') values.push(value ? 'active' : 'inactive')
    if (key === 'activityStatus') {
      if (typeof value === 'boolean') values.push(value ? 'active' : 'inactive')
      if (typeof value === 'string') values.push(value.toLowerCase())
    }
  }
  collect(record)
  return {
    text: values.join(' ').toLowerCase().replace(/\s+/g, ' '),
    compactValues,
    phones: phones.filter(Boolean),
  }
}

function matchesRecordSearch(record, query) {
  const normalizedQuery = String(query ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (!normalizedQuery) return true
  const { text, compactValues, phones } = profileSearchValues(record)
  const phoneLike = /^[+\d\s().-]+$/.test(normalizedQuery)
  const compactQuery = normalizedQuery.replace(/[^a-z\d]/g, '')
  if (phoneLike && compactQuery.length >= 4) {
    const normalizedPhoneQuery = normalizePhone(normalizedQuery)
    return compactValues.some(value => value.includes(compactQuery)) ||
      phones.some(phone => phone.includes(normalizedPhoneQuery))
  }
  const searchTokens = normalizedQuery
    .replace(/(^|\s)\+91(?=[\s-])/g, '$1')
    .split(' ')
    .filter(Boolean)
  return searchTokens.every(token => {
    const phoneToken = normalizePhone(token)
    return text.includes(token) ||
      (phoneToken.length >= 3 && phones.some(phone => phone.includes(phoneToken)))
  })
}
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
function AddStaffModal({ onClose, onDone, onStaffAdded }) {
  const { showSuccess, showError, showWarning } = useToast()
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
          setLoadErr('Departments or designations are not configured. Please contact the college office.')
          setDepts([])
          setDesignations([])
          return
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
    setSubmitErr('')
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))

    if (!data.name?.trim() || !data.email?.trim() || !data.phone?.trim()) {
      setSubmitErr('Please fill in all required fields.')
      showWarning('Please fill in all required fields.')
      return
    }
    if (!data.departmentId) {
      setSubmitErr('Please select a department.')
      showWarning('Please select a department.')
      return
    }
    if (!data.designation) {
      setSubmitErr('Please select a designation.')
      showWarning('Please select a designation.')
      return
    }
    if (!form.reportValidity()) {
      setSubmitErr('Please fill in all required fields.')
      showWarning('Please fill in all required fields.')
      return
    }

    data.name = data.name.trim()
    data.email = data.email.trim()
    data.phone = data.phone.trim()
    setBusy(true)
    try {
      await api.addStaff(data)
      await onStaffAdded?.()
      showSuccess('Staff added successfully.')
      setSuccess(true)
    } catch (err) {
      setSubmitErr(err.message)
      showError('Failed to add staff.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Add Staff" onClose={onClose}>
      {success ? (
        <div className="grid gap-3">
          <p role="status" className="font-semibold text-(--ok)">
            Staff member added. An invitation email has been sent with a link to set their password.
          </p>
          <button className="btn p justify-center" type="button" onClick={onDone}>Done</button>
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
                <option key={designationValue(d)} value={designationValue(d)}>{designationLabel(d)}</option>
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
          {busy ? 'Please wait…' : 'Send invitation'}
          </button>
        </form>
      )}
    </Modal>
  )
}

function StatusBadge({ isActive }) {
  return (
    <span className={`admin-status-badge${isActive ? ' is-active' : ''}`}>
      {isActive ? 'Active' : 'Inactive'}
    </span>
  )
}

function SectionSearchCard({ id, label, placeholder, value, onChange, onSubmit, active, onClear, onAdd, addLabel, addRef }) {
  const hasAddButton = Boolean(onAdd && addLabel)
  return (
    <section className="card office-department-panel">
      <form onSubmit={onSubmit} className={`office-department-search${hasAddButton ? '' : ' office-department-search--no-add'}`}>
        <input
          id={id}
          type="search"
          aria-label={label}
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder={placeholder}
        />
        <div className={`office-department-search-actions${hasAddButton ? '' : ' office-department-search-actions--single'}`}>
          <button className="btn p" type="submit">Search</button>
          {hasAddButton && <button ref={addRef} className="btn p" type="button" onClick={onAdd}>{addLabel}</button>}
          {active && <button className="office-department-clear" type="button" onClick={onClear}>Clear</button>}
        </div>
      </form>
    </section>
  )
}

const hasDepartmentValue = value => value !== null && value !== undefined &&
  (typeof value !== 'string' || value.trim() !== '') &&
  (!Array.isArray(value) || value.length > 0) &&
  (typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > 0)

const departmentFieldLabel = field => ({
  createdAt: 'Created on',
  updatedAt: 'Last updated',
  activityStatus: 'Status',
})[field] || field
  .replace(/([A-Z])/g, ' $1')
  .replace(/[_-]+/g, ' ')
  .replace(/^./, char => char.toUpperCase())

function departmentFieldValue(field, value) {
  if (/date|at$/i.test(field)) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date)
    }
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function profileFieldLabel(field) {
  return ({
    _id: 'Profile ID',
    prn: 'PRN',
    branch: 'Department',
    currentYear: 'Current year',
    admissionYear: 'Admission year',
    passoutYear: 'Passout year',
    createdAt: 'Created on',
    updatedAt: 'Last updated',
  })[field] || field
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, char => char.toUpperCase())
}

function departmentActiveStatus(department) {
  if (hasDepartmentValue(department.isActive)) return department.isActive !== false
  if (!hasDepartmentValue(department.activityStatus)) return null
  if (typeof department.activityStatus === 'string') {
    return department.activityStatus.toLowerCase() === 'active'
  }
  return Boolean(department.activityStatus)
}

export function AdminSectionContent({ initialTab = 'departments' }) {
  const { showSuccess, showError } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState(initialTab)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [departments, setDepartments] = useState([])
  const [designations, setDesignations] = useState([])
  const [staff, setStaff] = useState([])
  const [staffHasLoaded, setStaffHasLoaded] = useState(false)
  const [studentsHaveLoaded, setStudentsHaveLoaded] = useState(false)
  const [showAddStaff, setShowAddStaff] = useState(false)
  const departmentOptionsLoaded = useRef(false)
  const [students, setStudents] = useState([])
  const [search, setSearch] = useState(() => searchParams.get('q') || '')
  const [appliedSearch, setAppliedSearch] = useState(() => searchParams.get('q') || '')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [recordCount, setRecordCount] = useState(0)
  const [departmentPage, setDepartmentPage] = useState(1)
  const [departmentForm, setDepartmentForm] = useState({ name: '', code: '' })
  const [departmentInitialForm, setDepartmentInitialForm] = useState({ name: '', code: '' })
  const [departmentEditId, setDepartmentEditId] = useState('')
  const [showDepartmentForm, setShowDepartmentForm] = useState(false)
  const [departmentFieldErrors, setDepartmentFieldErrors] = useState({})
  const [departmentSubmitError, setDepartmentSubmitError] = useState('')
  const [departmentViewDetails, setDepartmentViewDetails] = useState(null)
  const [departmentListSearch, setDepartmentListSearch] = useState(() => searchParams.get('q') || '')
  const [appliedDepartmentSearch, setAppliedDepartmentSearch] = useState(() => searchParams.get('q') || '')
  const [departmentLoadFailed, setDepartmentLoadFailed] = useState(false)
  const [departmentViewLoading, setDepartmentViewLoading] = useState(false)
  const [departmentViewError, setDepartmentViewError] = useState('')
  const departmentDetailsCacheRef = useRef(new Map())
  const departmentViewRequestRef = useRef(0)
  const departmentViewTriggerRef = useRef(null)
  const departmentFormTriggerRef = useRef(null)
  const departmentAddButtonRef = useRef(null)
  const departmentNameInputRef = useRef(null)
  const [editProfile, setEditProfile] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [editFieldErrors, setEditFieldErrors] = useState({})
  const [editSubmitError, setEditSubmitError] = useState('')
  const [editInitialValues, setEditInitialValues] = useState({})
  const editFirstInputRef = useRef(null)
  const editTriggerRef = useRef(null)
  const staffViewTriggerRef = useRef(null)
  const studentViewTriggerRef = useRef(null)
  const addStaffButtonRef = useRef(null)
  const [staffDetails, setStaffDetails] = useState(null)
  const [studentDetails, setStudentDetails] = useState(null)
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [rowBusy, setRowBusy] = useState({})
  const rowBusyRef = useRef(new Set())
  const rowKey = (type, action, id) => `${type}:${action}:${id}`
  const rowBusyFor = (type, action, id) => Boolean(rowBusy[rowKey(type, action, id)])
  async function runRowAction(type, action, id, task) {
    const key = rowKey(type, action, id)
    if (rowBusyRef.current.has(key)) return undefined
    rowBusyRef.current.add(key)
    setRowBusy(current => ({ ...current, [key]: true }))
    try {
      return await task()
    } finally {
      rowBusyRef.current.delete(key)
      setRowBusy(current => {
        if (!current[key]) return current
        const next = { ...current }
        delete next[key]
        return next
      })
    }
  }

  async function loadDepartmentOptions(force = false) {
    if (departmentOptionsLoaded.current && !force) return
    const result = await api.getDepartments()
    setDepartments(result.departments)
    setDesignations(result.designations)
    departmentOptionsLoaded.current = true
  }

  async function fetchStaffById(staffProfileId) {
    try {
      const profile = await api.getStaff(staffProfileId)
      if (!profile) {
        setStaff([])
        setPagination(null)
        setRecordCount(0)
        setStaffHasLoaded(true)
        return null
      }

      setStaff([profile])
      setPagination(null)
      setRecordCount(1)
      setStaffHasLoaded(true)
      return profile
    } catch (err) {
      if (err.message?.toLowerCase().includes('not found')) {
        setStaff([])
        setPagination(null)
        setRecordCount(0)
        setStaffHasLoaded(true)
        setError('')
      } else {
        setError(err.message)
      }
      return null
    }
  }

  async function fetchStudentById(studentProfileId) {
    try {
      const profile = await api.getStudent(studentProfileId)
      if (!profile) {
        setStudents([])
        setPagination(null)
        setRecordCount(0)
        setStudentsHaveLoaded(true)
        return null
      }

      setStudents([profile])
      setPagination(null)
      setRecordCount(1)
      setStudentsHaveLoaded(true)
      return profile
    } catch (err) {
      setStudents([])
      setPagination(null)
      setRecordCount(0)
      setStudentsHaveLoaded(true)
      if (err.message?.toLowerCase().includes('not found')) {
        setError('')
      } else {
        setError(err.message)
      }
      return null
    }
  }

  async function load(requestedPage = page, refreshDepartments = false, silent = false) {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setError('')
    setDepartmentLoadFailed(false)
    try {
      await loadDepartmentOptions(refreshDepartments || tab === 'departments')
      if (tab === 'staff') {
        const staffSearch = appliedSearch.trim()
        if (isProfileId(staffSearch)) {
          await fetchStaffById(staffSearch)
          return
        }

        const result = await api.getStaffList({
          page: requestedPage,
          limit: 10,
          search: appliedSearch,
          departmentId: '',
          designation: '',
        })
        setStaff(result.staff)
        setPagination(result.pagination)
        const total = getProfileTotal(result.pagination, result.staff.length)
        setRecordCount(total)
        setStaffHasLoaded(true)
      } else if (tab === 'students') {
        const studentSearch = appliedSearch.trim()
        if (isProfileId(studentSearch)) {
          await fetchStudentById(studentSearch)
          return
        }

        const result = await api.getStudentList({
          page: requestedPage,
          limit: 10,
          search: appliedSearch,
          departmentId: '',
          currentYear: '',
        })
        setStudents(result.students)
        setPagination(result.pagination)
        const total = getProfileTotal(result.pagination, result.students.length)
        setRecordCount(total)
        setStudentsHaveLoaded(true)
      } else {
        setPagination(null)
      }
    } catch (err) {
      setError(err.message)
      setDepartmentLoadFailed(tab === 'departments')
      if (tab === 'students') showError('Failed to fetch students.')
    } finally {
      if (silent) setRefreshing(false)
      else setLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'departments') load()
  }, [tab])

  useEffect(() => {
    if (tab !== 'departments') load()
  }, [tab, page, appliedSearch])

  useEffect(() => {
    const query = searchParams.get('q') || ''
    if (Array.from(searchParams.keys()).some(key => key !== 'q')) {
      const cleanParams = new URLSearchParams()
      if (query) cleanParams.set('q', query)
      setSearchParams(cleanParams, { replace: true })
    }
    setSearch(query)
    setAppliedSearch(query)
    setDepartmentListSearch(query)
    setAppliedDepartmentSearch(query)
    setPage(1)
    setDepartmentPage(1)
  }, [searchParams, setSearchParams])

  useEffect(() => {
    if (showDepartmentForm) requestAnimationFrame(() => departmentNameInputRef.current?.focus())
  }, [showDepartmentForm])

  const departmentSearchActive = Boolean(appliedDepartmentSearch.trim())
  const managementSearchActive = Boolean(appliedSearch.trim())
  const filteredDepartments = departments
    .filter(department => matchesRecordSearch(department, appliedDepartmentSearch))
    .sort((left, right) => {
      const exactCodeQuery = appliedDepartmentSearch.trim().toLowerCase()
      const exactLeft = Boolean(exactCodeQuery) && String(left.code ?? '').trim().toLowerCase() === exactCodeQuery
      const exactRight = Boolean(exactCodeQuery) && String(right.code ?? '').trim().toLowerCase() === exactCodeQuery
      return Number(exactRight) - Number(exactLeft)
    })
  const filteredStaff = staff.filter(item => matchesRecordSearch(item, appliedSearch))
  const filteredStudents = students.filter(item => matchesRecordSearch(item, appliedSearch))
  const departmentTotalPages = Math.ceil(filteredDepartments.length / 10)
  const currentDepartmentPage = Math.min(departmentPage, Math.max(departmentTotalPages, 1))
  const visibleDepartments = filteredDepartments.slice((currentDepartmentPage - 1) * 10, currentDepartmentPage * 10)
  const profileTotalPages = Number(pagination?.totalPages) || Math.ceil(recordCount / 10)
  const currentProfilePage = Number(pagination?.currentPage) || page

  useEffect(() => {
    if (departmentPage > Math.max(departmentTotalPages, 1)) {
      setDepartmentPage(Math.max(departmentTotalPages, 1))
    }
  }, [departmentPage, departmentTotalPages])

  function persistSearchQuery(query) {
    const nextParams = new URLSearchParams()
    if (query) nextParams.set('q', query)
    setSearchParams(nextParams, { replace: true })
  }

  function applyManagementSearch(e) {
    e.preventDefault()
    const query = search.trim()
    setSearch(query)
    setAppliedSearch(query)
    persistSearchQuery(query)
    if (page !== 1) setPage(1)
  }

  function clearManagementSearch() {
    setSearch('')
    setAppliedSearch('')
    persistSearchQuery('')
    if (page !== 1) setPage(1)
  }

  function applyDepartmentListSearch(e) {
    e.preventDefault()
    const query = departmentListSearch.trim()
    setDepartmentListSearch(query)
    setAppliedDepartmentSearch(query)
    setDepartmentPage(1)
    persistSearchQuery(query)
  }

  function clearDepartmentListSearch() {
    setDepartmentListSearch('')
    setAppliedDepartmentSearch('')
    setDepartmentPage(1)
    persistSearchQuery('')
  }

  async function loadDepartmentDetails(department) {
    const departmentId = department._id ?? department.id
    if (!departmentId) return

    const cachedDetails = departmentDetailsCacheRef.current.get(departmentId)
    if (cachedDetails) {
      setDepartmentViewDetails(current => current ? { ...current, ...cachedDetails } : current)
      return
    }

    const requestId = ++departmentViewRequestRef.current
    setDepartmentViewLoading(true)
    setDepartmentViewError('')
    try {
      const details = await api.getDepartment(departmentId)
      if (!details) throw new Error('Department details could not be loaded.')
      if (requestId !== departmentViewRequestRef.current) return
      departmentDetailsCacheRef.current.set(departmentId, details)
      setDepartmentViewDetails(current => current ? { ...current, ...details } : current)
    } catch (err) {
      if (requestId === departmentViewRequestRef.current) setDepartmentViewError(err.message)
    } finally {
      if (requestId === departmentViewRequestRef.current) setDepartmentViewLoading(false)
    }
  }

  function viewDepartment(department, event) {
    departmentViewTriggerRef.current = event.currentTarget
    setDepartmentViewDetails(department)
    setDepartmentViewError('')
    setDepartmentViewLoading(false)
    loadDepartmentDetails(department)
  }

  function closeDepartmentDetails() {
    departmentViewRequestRef.current += 1
    setDepartmentViewDetails(null)
    setDepartmentViewError('')
    setDepartmentViewLoading(false)
    requestAnimationFrame(() => departmentViewTriggerRef.current?.focus())
  }

  function openAddDepartment(event) {
    departmentFormTriggerRef.current = event.currentTarget
    setDepartmentEditId('')
    setDepartmentForm({ name: '', code: '' })
    setDepartmentInitialForm({ name: '', code: '' })
    setDepartmentFieldErrors({})
    setDepartmentSubmitError('')
    setShowDepartmentForm(true)
  }

  function focusDepartmentFormTrigger() {
    const trigger = departmentFormTriggerRef.current
    if (trigger?.isConnected) trigger.focus()
    else departmentAddButtonRef.current?.focus()
  }

  function closeDepartmentForm(restoreFocus = true, skipDiscardConfirmation = false) {
    const hasChanges = departmentEditId && (
      departmentForm.name.trim() !== departmentInitialForm.name.trim() ||
      departmentForm.code.trim() !== departmentInitialForm.code.trim()
    )
    if (!skipDiscardConfirmation && hasChanges && !window.confirm('Discard changes?')) return
    setShowDepartmentForm(false)
    setDepartmentEditId('')
    setDepartmentForm({ name: '', code: '' })
    setDepartmentInitialForm({ name: '', code: '' })
    setDepartmentFieldErrors({})
    setDepartmentSubmitError('')
    if (restoreFocus) requestAnimationFrame(focusDepartmentFormTrigger)
  }

  async function refreshStaffAfterAdd() {
    await load(page, false, true)
  }

  async function submitDepartment(e) {
    e.preventDefault()
    const fields = {
      name: departmentForm.name.trim(),
      code: departmentForm.code.trim(),
    }
    const fieldErrors = {
      name: fields.name ? '' : 'Department name is required.',
      code: fields.code ? '' : 'Department code is required.',
    }
    setDepartmentFieldErrors(fieldErrors)
    if (fieldErrors.name || fieldErrors.code) return

    setBusy(true)
    setDepartmentSubmitError('')
    const isUpdate = Boolean(departmentEditId)
    try {
      if (isUpdate) {
        await api.updateDepartment(departmentEditId, fields)
        departmentDetailsCacheRef.current.delete(departmentEditId)
      } else {
        await api.createDepartment(fields)
      }
      closeDepartmentForm(false, true)
      await load(page, false, true)
      showSuccess(isUpdate ? 'Department updated successfully.' : 'Department added.')
      requestAnimationFrame(focusDepartmentFormTrigger)
    } catch (err) {
      setDepartmentSubmitError(err.message || 'Department operation failed.')
    } finally {
      setBusy(false)
    }
  }

  function editDepartment(departmentId, event) {
    departmentFormTriggerRef.current = event.currentTarget
    return runRowAction('dept', 'edit', departmentId, async () => {
      setError('')
      try {
        const department = await api.getDepartment(departmentId)
        setDepartmentEditId(department._id ?? departmentId)
        const values = { name: department.name ?? '', code: department.code ?? '' }
        setDepartmentForm(values)
        setDepartmentInitialForm(values)
        setDepartmentFieldErrors({})
        setDepartmentSubmitError('')
        setShowDepartmentForm(true)
      } catch (err) {
        setError(err.message)
      }
    })
  }

  function setDepartmentStatus(department, isActive) {
    const departmentId = department._id ?? department.id
    return runRowAction('dept', 'status', departmentId, async () => {
      setError('')
      try {
        await api.updateDepartment(departmentId, { activityStatus: isActive })
        departmentDetailsCacheRef.current.delete(departmentId)
        setDepartments(current => current.map(item =>
          (item._id ?? item.id) === departmentId
            ? { ...item, isActive, activityStatus: isActive }
            : item
        ))
        showSuccess(isActive ? 'Department activated successfully.' : 'Department deactivated successfully.')
      } catch (err) {
        setError(err.message)
        showError(err.message || 'Department status update failed.')
      }
    })
  }

  function editStaff(staffProfileId) {
    return runRowAction('staff', 'edit', staffProfileId, async () => {
      setError('')
      try {
        const staff = await api.getStaff(staffProfileId)
        if (!staff) throw new Error('Staff member not found.')
        const values = {
          name: staff.name ?? '',
          email: staff.email ?? '',
          phone: staff.phone ?? '',
          departmentId: staff.departmentId ?? '',
          designation: staff.designation ?? '',
        }
        setEditInitialValues(values)
        setEditForm(values)
        setEditFieldErrors({})
        setEditSubmitError('')
        setEditProfile({ type: 'staff', item: staff })
      } catch (err) {
        setError(err.message)
        showError(
          err.message?.toLowerCase().includes('not found')
            ? 'Staff member not found.'
            : 'Failed to fetch staff details. Please try again.'
        )
      }
    })
  }

  function viewStaff(staffProfileId, event) {
    staffViewTriggerRef.current = event.currentTarget
    return runRowAction('staff', 'view', staffProfileId, async () => {
      setError('')
      try {
        const profile = await api.getStaff(staffProfileId)
        if (!profile) throw new Error('Staff member not found.')
        setStaffDetails(profile)
        showSuccess('Staff details fetched successfully.')
      } catch (err) {
        setError(err.message)
        showError(
          err.message?.toLowerCase().includes('not found')
            ? 'Staff member not found.'
            : 'Failed to fetch staff details. Please try again.'
        )
      }
    })
  }

  function viewStudent(studentProfileId, event) {
    studentViewTriggerRef.current = event.currentTarget
    return runRowAction('student', 'view', studentProfileId, async () => {
      setError('')
      try {
        const student = await api.getStudent(studentProfileId)
        if (!student) throw new Error('Student not found.')
        setStudentDetails(student)
        showSuccess('Student details fetched successfully.')
      } catch (err) {
        setError(err.message)
        showError('Failed to fetch student details.')
      }
    })
  }

  function editStudent(studentProfileId, event) {
    editTriggerRef.current = event.currentTarget
    return runRowAction('student', 'edit', studentProfileId, async () => {
      setError('')
      try {
        const student = await api.getStudent(studentProfileId)
        if (!student) throw new Error('Student not found.')
        const values = {
          name: student.name ?? '',
          email: student.email ?? '',
          phone: student.phone ?? '',
          prn: student.prn ?? '',
          departmentId: student.departmentId ?? '',
          currentYear: student.currentYear == null ? '' : String(student.currentYear),
          admissionYear: student.admissionYear == null ? '' : String(student.admissionYear),
          passoutYear: student.passoutYear == null ? '' : String(student.passoutYear),
        }
        setEditInitialValues(values)
        setEditForm(values)
        setEditFieldErrors({})
        setEditSubmitError('')
        setEditProfile({ type: 'student', item: student })
      } catch (err) {
        setError(err.message)
        showError('Failed to fetch student details.')
      }
    })
  }

  useEffect(() => {
    if (editProfile) requestAnimationFrame(() => editFirstInputRef.current?.focus())
  }, [editProfile])

  function isProfileEditDirty() {
    return Object.keys(editInitialValues).some(field =>
      String(editForm[field] ?? '').trim() !== String(editInitialValues[field] ?? '').trim()
    )
  }

  function closeProfileEdit() {
    if (busy) return
    if (isProfileEditDirty() && !window.confirm('Discard changes?')) return
    setEditProfile(null)
    setEditFieldErrors({})
    setEditSubmitError('')
    requestAnimationFrame(() => editTriggerRef.current?.focus())
  }

  function closeProfileDetails(type) {
    if (type === 'staff') {
      setStaffDetails(null)
      requestAnimationFrame(() => staffViewTriggerRef.current?.focus())
    } else {
      setStudentDetails(null)
      requestAnimationFrame(() => studentViewTriggerRef.current?.focus())
    }
  }

  async function copyProfileId(profileId, profileName) {
    try {
      await navigator.clipboard.writeText(profileId)
      showSuccess(`${profileName} ID copied successfully.`)
    } catch {
      showError(`Failed to copy ${profileName} ID.`)
    }
  }

  function setProfileStatus(type, item, isActive) {
    return runRowAction(type, 'status', item._id, async () => {
      setError('')
      try {
        if (type === 'student') {
          await api.setStudentStatus(item._id, isActive)
          setStudents(current => current.map(student =>
            student._id === item._id ? { ...student, isActive } : student
          ))
          showSuccess(isActive ? 'Student activated successfully.' : 'Student deactivated successfully.')
        } else {
          await api.setStaffStatus(item._id, isActive)
          setStaff(current => current.map(staffMember =>
            staffMember._id === item._id ? { ...staffMember, isActive } : staffMember
          ))
          showSuccess(isActive ? 'Staff activated successfully.' : 'Staff deactivated successfully.')
        }
      } catch (err) {
        setError(err.message)
        showError(err.message || (isActive ? `Failed to activate ${type}.` : `Failed to deactivate ${type}.`))
      }
    })
  }

  async function submitProfileEdit(e) {
    e.preventDefault()
    if (!editProfile || busy) return
    const type = editProfile.type
    const requiredFields = type === 'staff'
      ? ['name', 'email', 'phone', 'departmentId', 'designation']
      : ['name', 'email', 'phone', 'prn', 'departmentId', 'currentYear', 'admissionYear', 'passoutYear']
    const errors = {}
    requiredFields.forEach(field => {
      if (!String(editForm[field] ?? '').trim()) errors[field] = 'This field is required.'
    })
    if (editForm.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.email.trim())) {
      errors.email = 'Enter a valid email address.'
    }
    if (editForm.phone && !/^\d{10}$/.test(editForm.phone.trim())) {
      errors.phone = 'Enter a phone number with 10 digits.'
    }
    if (type === 'student') {
      if (editForm.currentYear && (!Number.isInteger(Number(editForm.currentYear)) || Number(editForm.currentYear) < 1 || Number(editForm.currentYear) > 6)) {
        errors.currentYear = 'Enter a year from 1 to 6.'
      }
      ;['admissionYear', 'passoutYear'].forEach(field => {
        if (editForm[field] && (!Number.isInteger(Number(editForm[field])) || Number(editForm[field]) < 2000)) {
          errors[field] = 'Enter a year from 2000 onward.'
        }
      })
    }
    setEditFieldErrors(errors)
    if (Object.keys(errors).length) return

    try {
      setBusy(true)
      setEditSubmitError('')
      const fields = type === 'staff'
        ? ['name', 'email', 'phone', 'departmentId', 'designation']
        : ['name', 'email', 'phone', 'prn', 'departmentId', 'currentYear', 'admissionYear', 'passoutYear']
      const changedFields = Object.fromEntries(fields
        .map(field => {
          const value = ['currentYear', 'admissionYear', 'passoutYear'].includes(field)
            ? Number(editForm[field])
            : String(editForm[field] ?? '').trim()
          return [field, value]
        })
        .filter(([field, value]) => String(value) !== String(editInitialValues[field] ?? '')))
      if (!Object.keys(changedFields).length) return
      if (type === 'staff') {
        const updatedStaff = await api.updateStaff(editProfile.item._id, changedFields)
        if (updatedStaff) {
          setStaff(current => current.map(staffMember =>
            staffMember._id === editProfile.item._id ? updatedStaff : staffMember
          ))
        }
        setEditProfile(null)
        showSuccess('Staff member updated.')
      } else {
        const updatedStudent = await api.updateStudent(editProfile.item._id, changedFields)
        if (updatedStudent) {
          setStudents(current => current.map(student =>
            student._id === editProfile.item._id ? updatedStudent : student
          ))
        }
        setEditProfile(null)
        showSuccess('Student updated.')
      }
      requestAnimationFrame(() => editTriggerRef.current?.focus())
    } catch (err) {
      setEditSubmitError(err.message || 'The profile could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  function renderProfileDetails(profile, type) {
    const name = hasDepartmentValue(profile.name) ? profile.name : ''
    const subtitle = type === 'staff' ? profile.designation : profile.prn
    const profileId = profile._id ?? profile.id
    const excludedFields = new Set([
      '_id', 'id', '__v', 'name', 'designation', 'prn', 'isActive',
      'departmentId', 'department', 'user', 'userId', 'password',
      'passwordHash', 'resetToken',
    ])
    const fields = Object.entries(profile).filter(([field, value]) =>
      !excludedFields.has(field) && !field.startsWith('__') && hasDepartmentValue(value)
    )
    return (
      <Modal
        title={type === 'staff' ? 'Staff details' : 'Student details'}
        onClose={() => closeProfileDetails(type)}
      >
        <div className="admin-student-detail-modal">
          {(name || hasDepartmentValue(subtitle) || typeof profile.isActive === 'boolean') && (
            <div className="admin-student-details-heading">
              <div>
                {name && <h3>{name}</h3>}
                {hasDepartmentValue(subtitle) && <p>{subtitle}</p>}
              </div>
              {typeof profile.isActive === 'boolean' && <StatusBadge isActive={profile.isActive} />}
            </div>
          )}
          <dl className="admin-staff-details">
            {hasDepartmentValue(profileId) && (
              <div className="admin-student-id-row">
                <dt>{type === 'staff' ? 'Staff ID' : 'Student ID'}</dt>
                <dd>
                  <span>{profileId}</span>
                  <button
                    className="admin-copy-id"
                    type="button"
                    aria-label={`Copy ${type === 'staff' ? 'Staff' : 'Student'} ID`}
                    onClick={() => copyProfileId(profileId, type === 'staff' ? 'Staff' : 'Student')}
                  >
                    <Copy size={14} aria-hidden="true" />
                  </button>
                </dd>
              </div>
            )}
            {fields.map(([field, value]) => (
              <div key={field}>
                <dt>{profileFieldLabel(field)}</dt>
                <dd>{departmentFieldValue(field, value)}</dd>
              </div>
            ))}
            {typeof profile.isActive === 'boolean' && (
              <div><dt>Status</dt><dd><StatusBadge isActive={profile.isActive} /></dd></div>
            )}
          </dl>
        </div>
      </Modal>
    )
  }

  function renderEditField(name, label, options = {}) {
    const errorId = `profile-edit-${name}-error`
    const fieldProps = {
      name,
      required: true,
      value: editForm[name] ?? '',
      'aria-invalid': Boolean(editFieldErrors[name]),
      'aria-describedby': editFieldErrors[name] ? errorId : undefined,
      onChange: event => {
        setEditForm(current => ({ ...current, [name]: event.target.value }))
        setEditFieldErrors(current => ({ ...current, [name]: '' }))
        setEditSubmitError('')
      },
    }
    return (
      <label key={name} className="office-edit-field">
        {label}
        {options.choices ? (
          <select {...fieldProps}>
            <option value="">Select {label.toLowerCase()}…</option>
            {options.choices.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        ) : (
          <input
            {...fieldProps}
            ref={name === 'name' ? editFirstInputRef : undefined}
            type={options.type || 'text'}
            inputMode={options.inputMode}
            min={options.min}
            max={options.max}
            readOnly={options.readOnly}
          />
        )}
        {editFieldErrors[name] && <span id={errorId} role="alert" className="text-sm text-(--red)">{editFieldErrors[name]}</span>}
      </label>
    )
  }

  return (
    <>
      {error && (
        <div>
          <p role="alert" className="font-semibold text-(--red)">{error}</p>
          {(departmentLoadFailed || tab !== 'departments') && (
            <button type="button" className="btn g sm mt-2" onClick={() => load()} disabled={loading}>Retry</button>
          )}
        </div>
      )}
      {loading ? <p role="status">Loading…</p> : (
        <div className="office-department-stack">
          {refreshing && <p role="status" className="text-sm text-(--muted)">Updating…</p>}
          {tab === 'departments' && (
            <>
              <SectionSearchCard
                id="department-list-search"
                label="Search departments"
                placeholder="Search by name, code, ID..."
                value={departmentListSearch}
                onChange={setDepartmentListSearch}
                onSubmit={applyDepartmentListSearch}
                active={departmentSearchActive}
                onClear={clearDepartmentListSearch}
                onAdd={openAddDepartment}
                addLabel="Add Department"
                addRef={departmentAddButtonRef}
              />
              <div className="office-department-list" aria-label="Department list">
                {visibleDepartments.map(department => {
                  const isActive = departmentActiveStatus(department) !== false
                  const departmentId = department._id ?? department.id
                  return (
                  <article key={department._id ?? department.id} className="office-staff-member admin-staff-card office-department-row">
                    <div className="admin-record-copy">
                      <div>
                        {hasDepartmentValue(department.name) && <b>{department.name}</b>}
                        {hasDepartmentValue(department.code) && <span className="text-(--muted)"> ({department.code})</span>}
                      </div>
                    </div>
                    <div className="admin-record-actions">
                      <div className="admin-staff-actions">
                        <button className="btn g sm" type="button" onClick={event => viewDepartment(department, event)}>View Details</button>
                        <button className="btn g sm" type="button" disabled={rowBusyFor('dept', 'edit', departmentId)} onClick={event => editDepartment(departmentId, event)}>{rowBusyFor('dept', 'edit', departmentId) ? 'Please wait…' : 'Edit'}</button>
                        <button className="btn p sm" type="button" disabled={rowBusyFor('dept', 'status', departmentId)} onClick={() => setDepartmentStatus(department, !isActive)}>
                          {rowBusyFor('dept', 'status', departmentId) ? 'Please wait…' : (isActive ? 'Deactivate' : 'Activate')}
                        </button>
                      </div>
                      <StatusBadge isActive={isActive} />
                    </div>
                  </article>
                  )
                })}
                {!filteredDepartments.length && (departmentSearchActive ? (
                  <p className="office-department-no-results">
                    No departments match your search.
                  </p>
                ) : !departments.length ? <p className="text-sm text-(--muted)">No departments found.</p> : null)}
              </div>
              {departmentTotalPages > 1 && (
                <nav className="office-pagination" aria-label="Department pages">
                  <button className="btn g sm" type="button" disabled={currentDepartmentPage <= 1} onClick={() => setDepartmentPage(value => value - 1)}>Previous</button>
                  <div className="office-pagination-numbers">
                    {Array.from({ length: departmentTotalPages }, (_, index) => index + 1).map(pageNumber => (
                      <button
                        key={pageNumber}
                        className={`btn g sm office-page-number${currentDepartmentPage === pageNumber ? ' is-current' : ''}`}
                        type="button"
                        aria-current={currentDepartmentPage === pageNumber ? 'page' : undefined}
                        onClick={() => setDepartmentPage(pageNumber)}
                      >
                        {pageNumber}
                      </button>
                    ))}
                  </div>
                  <button className="btn g sm" type="button" disabled={currentDepartmentPage >= departmentTotalPages} onClick={() => setDepartmentPage(value => value + 1)}>Next</button>
                </nav>
              )}
            </>
          )}

          {tab !== 'departments' && (
            <>
              <SectionSearchCard
                id={`${tab}-list-search`}
                label={tab === 'staff' ? 'Search staff' : 'Search students'}
                placeholder={tab === 'staff' ? 'Search staff...' : 'Search students...'}
                value={search}
                onChange={setSearch}
                onSubmit={applyManagementSearch}
                active={managementSearchActive}
                onClear={clearManagementSearch}
                onAdd={tab === 'staff' ? () => setShowAddStaff(true) : undefined}
                addLabel={tab === 'staff' ? 'Add Staff' : undefined}
                addRef={tab === 'staff' ? addStaffButtonRef : undefined}
              />
            </>
          )}

          {tab === 'staff' && (filteredStaff.length ? filteredStaff.slice(0, 10).map(item => (
            <article key={item._id} className="office-staff-member admin-staff-card admin-record-card">
              <div className="admin-record-copy">
                <p className="font-semibold">{item.name}</p>
                <p className="admin-staff-designation">{item.designation || 'Staff'}</p>
              </div>
              <div className="admin-record-actions">
                <div className="admin-staff-actions">
                  <button className="btn g sm" type="button" disabled={rowBusyFor('staff', 'view', item._id)} onClick={event => viewStaff(item._id, event)}>{rowBusyFor('staff', 'view', item._id) ? 'Please wait…' : 'View Details'}</button>
                  <button className="btn g sm" type="button" disabled={rowBusyFor('staff', 'edit', item._id)} onClick={event => { editTriggerRef.current = event.currentTarget; editStaff(item._id) }}>{rowBusyFor('staff', 'edit', item._id) ? 'Please wait…' : 'Edit'}</button>
                  <button className="btn p sm" type="button" disabled={rowBusyFor('staff', 'status', item._id)} onClick={() => setProfileStatus('staff', item, !item.isActive)}>{rowBusyFor('staff', 'status', item._id) ? 'Please wait…' : (item.isActive ? 'Deactivate' : 'Activate')}</button>
                </div>
                <StatusBadge isActive={Boolean(item.isActive)} />
              </div>
            </article>
          )) : staffHasLoaded && (
            <p className="office-department-no-results">
              {managementSearchActive ? 'No staff members match your search.' : 'No staff members found.'}
              {managementSearchActive && <button className="office-department-clear" type="button" onClick={clearManagementSearch}>Clear</button>}
            </p>
          ))}

          {tab === 'students' && filteredStudents.slice(0, 10).map(item => (
            <article key={item._id} className="office-staff-member admin-staff-card admin-student-card admin-record-card">
              <div className="admin-record-copy">
                {hasDepartmentValue(item.name) && <p className="font-semibold">{item.name}</p>}
                {hasDepartmentValue(item.prn) && <p className="admin-staff-designation">{item.prn}</p>}
              </div>
              <div className="admin-record-actions">
                <div className="admin-staff-actions">
                  <button className="btn g sm" type="button" disabled={rowBusyFor('student', 'view', item._id)} onClick={event => viewStudent(item._id, event)}>{rowBusyFor('student', 'view', item._id) ? 'Please wait…' : 'View Details'}</button>
                  <button className="btn g sm" type="button" disabled={rowBusyFor('student', 'edit', item._id)} onClick={event => editStudent(item._id, event)}>{rowBusyFor('student', 'edit', item._id) ? 'Please wait…' : 'Edit'}</button>
                  <button className="btn p sm" type="button" disabled={rowBusyFor('student', 'status', item._id)} onClick={() => setProfileStatus('student', item, !item.isActive)}>{rowBusyFor('student', 'status', item._id) ? 'Please wait…' : (item.isActive ? 'Deactivate' : 'Activate')}</button>
                </div>
                <StatusBadge isActive={Boolean(item.isActive)} />
              </div>
            </article>
          ))}
          {tab === 'students' && !filteredStudents.length && studentsHaveLoaded && (
            <p className="office-department-no-results">
              {managementSearchActive ? 'No students match your search.' : 'No students found.'}
              {managementSearchActive && <button className="office-department-clear" type="button" onClick={clearManagementSearch}>Clear</button>}
            </p>
          )}

          {tab !== 'departments' && profileTotalPages > 1 && (
            <nav className="office-pagination" aria-label={`${tab === 'staff' ? 'Staff' : 'Student'} pages`}>
              <button className="btn g sm" type="button" disabled={currentProfilePage <= 1} onClick={() => setPage(value => value - 1)}>Previous</button>
              <div className="office-pagination-numbers">
                {Array.from({ length: profileTotalPages }, (_, index) => index + 1).map(pageNumber => (
                  <button
                    key={pageNumber}
                    className={`btn g sm office-page-number${currentProfilePage === pageNumber ? ' is-current' : ''}`}
                    type="button"
                    aria-current={currentProfilePage === pageNumber ? 'page' : undefined}
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                ))}
              </div>
              <button className="btn g sm" type="button" disabled={currentProfilePage >= profileTotalPages} onClick={() => setPage(value => value + 1)}>Next</button>
            </nav>
          )}
        </div>
      )}
      {showDepartmentForm && (
        <Modal
          title={departmentEditId ? 'Edit department' : 'Add department'}
          onClose={closeDepartmentForm}
        >
          <form onSubmit={submitDepartment} className="grid gap-3" noValidate>
            <label htmlFor="department-name" className="grid gap-1 text-sm font-semibold">Department name
              <input
                id="department-name"
                ref={departmentNameInputRef}
                autoFocus
                required
                value={departmentForm.name}
                aria-invalid={Boolean(departmentFieldErrors.name)}
                aria-describedby={departmentFieldErrors.name ? 'department-name-error' : undefined}
                onChange={event => {
                  const name = event.target.value
                  setDepartmentForm(current => ({ ...current, name }))
                  if (name.trim()) setDepartmentFieldErrors(current => ({ ...current, name: '' }))
                  setDepartmentSubmitError('')
                }}
              />
              {departmentFieldErrors.name && <span id="department-name-error" role="alert" className="text-sm text-(--red)">{departmentFieldErrors.name}</span>}
            </label>
            <label htmlFor="department-code" className="grid gap-1 text-sm font-semibold">Department code
              <input
                id="department-code"
                required
                value={departmentForm.code}
                aria-invalid={Boolean(departmentFieldErrors.code)}
                aria-describedby={departmentFieldErrors.code ? 'department-code-error' : undefined}
                onChange={event => {
                  const code = event.target.value
                  setDepartmentForm(current => ({ ...current, code }))
                  if (code.trim()) setDepartmentFieldErrors(current => ({ ...current, code: '' }))
                  setDepartmentSubmitError('')
                }}
              />
              {departmentFieldErrors.code && <span id="department-code-error" role="alert" className="text-sm text-(--red)">{departmentFieldErrors.code}</span>}
            </label>
            {departmentSubmitError && <p role="alert" className="font-semibold text-(--red)">{departmentSubmitError}</p>}
            <div className="admin-staff-actions">
              <button className="btn g sm" type="button" disabled={busy} onClick={closeDepartmentForm}>Cancel</button>
              <button
                className="btn p sm"
                type="submit"
                disabled={busy || Boolean(departmentEditId && (
                  departmentForm.name.trim() === departmentInitialForm.name.trim() &&
                  departmentForm.code.trim() === departmentInitialForm.code.trim()
                ))}
              >
                {busy ? 'Please wait…' : departmentEditId ? 'Update' : 'Add'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {departmentViewDetails && (
        <Modal title="Department details" onClose={closeDepartmentDetails}>
          <div className="admin-student-detail-modal">
            {departmentViewLoading && <p role="status">Loading department details…</p>}
            {departmentViewError && (
              <div className="office-department-detail-error">
                <p role="alert" className="font-semibold text-(--red)">{departmentViewError}</p>
                <button className="btn g sm" type="button" onClick={() => loadDepartmentDetails(departmentViewDetails)}>Retry</button>
              </div>
            )}
            <dl className="admin-staff-details">
              {hasDepartmentValue(departmentViewDetails.name) && <div><dt>Name</dt><dd>{departmentViewDetails.name}</dd></div>}
              {hasDepartmentValue(departmentViewDetails.code) && <div><dt>Code</dt><dd>{departmentViewDetails.code}</dd></div>}
              {departmentActiveStatus(departmentViewDetails) !== null && (
                <div><dt>Status</dt><dd><StatusBadge isActive={departmentActiveStatus(departmentViewDetails)} /></dd></div>
              )}
              {hasDepartmentValue(departmentViewDetails._id ?? departmentViewDetails.id) && (
                <div className="admin-student-id-row">
                  <dt>Department ID</dt>
                  <dd>
                    <span>{departmentFieldValue('id', departmentViewDetails._id ?? departmentViewDetails.id)}</span>
                    <button className="admin-copy-id" type="button" aria-label="Copy Department ID" onClick={() => copyProfileId(departmentFieldValue('id', departmentViewDetails._id ?? departmentViewDetails.id), 'Department')}>
                      <Copy size={14} aria-hidden="true" />
                    </button>
                  </dd>
                </div>
              )}
              {hasDepartmentValue(departmentViewDetails.createdAt) && (
                <div><dt>Created on</dt><dd>{departmentFieldValue('createdAt', departmentViewDetails.createdAt)}</dd></div>
              )}
              {hasDepartmentValue(departmentViewDetails.updatedAt) && (
                <div><dt>Last updated</dt><dd>{departmentFieldValue('updatedAt', departmentViewDetails.updatedAt)}</dd></div>
              )}
              {Object.entries(departmentViewDetails)
                .filter(([key, value]) => !['name', 'code', '_id', 'id', 'isActive', 'activityStatus', 'createdAt', 'updatedAt'].includes(key) && !key.startsWith('__') && hasDepartmentValue(value))
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{departmentFieldLabel(key)}</dt>
                    <dd>{departmentFieldValue(key, value)}</dd>
                  </div>
                ))}
            </dl>
          </div>
        </Modal>
      )}
      {showAddStaff && tab === 'staff' && (
        <AddStaffModal
          onClose={() => setShowAddStaff(false)}
          onDone={() => setShowAddStaff(false)}
          onStaffAdded={refreshStaffAfterAdd}
        />
      )}
      {editProfile && (
        <Modal
          title={editProfile.type === 'staff' ? 'Edit staff member' : 'Edit student'}
          onClose={closeProfileEdit}
          className="office-profile-edit-dialog"
        >
          <form onSubmit={submitProfileEdit} className="office-profile-edit-form" noValidate>
            {renderEditField('name', 'Name')}
            {renderEditField('email', 'Email', { type: 'email' })}
            {renderEditField('phone', 'Phone', { type: 'tel', inputMode: 'numeric' })}
            {editProfile.type === 'staff' ? (
              <>
                {renderEditField('departmentId', 'Department', {
                  choices: departments.map(department => ({
                    value: department._id ?? department.id,
                    label: department.name,
                  })),
                })}
                {renderEditField('designation', 'Designation', {
                  choices: designations.map(designation => ({
                    value: designationValue(designation),
                    label: designationLabel(designation),
                  })),
                })}
              </>
            ) : (
              <>
                {renderEditField('prn', 'PRN', { readOnly: true })}
                {renderEditField('departmentId', 'Department', {
                  choices: departments.map(department => ({
                    value: department._id ?? department.id,
                    label: department.name,
                  })),
                })}
                {renderEditField('currentYear', 'Current year', { type: 'number', min: 1, max: 6 })}
                {renderEditField('admissionYear', 'Admission year', { type: 'number', min: 2000 })}
                {renderEditField('passoutYear', 'Passout year', { type: 'number', min: 2000 })}
              </>
            )}
            {editSubmitError && <p role="alert" className="font-semibold text-(--red)">{editSubmitError}</p>}
            <div className="admin-staff-actions office-profile-edit-actions">
              <button className="btn g sm" type="button" disabled={busy} onClick={closeProfileEdit}>Cancel</button>
              <button className="btn p sm" type="submit" disabled={busy || !isProfileEditDirty()}>
                {busy ? 'Please wait…' : 'Update'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {staffDetails && renderProfileDetails(staffDetails, 'staff')}
      {studentDetails && renderProfileDetails(studentDetails, 'student')}
    </>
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
    me: await (async () => {
      const sessionUser = await api.session()
      if (sessionUser?.role === 'staff') {
        try {
          const profile = await api.getStaffProfile()
          return {
            ...sessionUser,
            name: profile.name || sessionUser.name,
            email: profile.userId?.email || sessionUser.email,
            phone: profile.phone || sessionUser.phone,
            branch: profile.departmentId?.name || sessionUser.branch,
            designation: profile.designation,
          }
        } catch {
          return sessionUser
        }
      }
      return sessionUser
    })(),
    students: [],
    notes: student ? await api.notifications() : [],
  }))
  if (q.loading) return <p className="p-10" role="status">Loading…</p>
  if (q.error) return <p className="p-10" role="alert">{q.error} <button className="btn g" type="button" onClick={q.reload}>Try again</button></p>
  const { requests, me, students, notes } = q.data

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
      {student ? (
        <Header className="student-header">
          <div className="student-header-actions">
            <button className="student-notifications" type="button" aria-label={`Notifications, ${unread} unread`} onClick={async () => { setModal({ type: 'notes' }); await api.readNotifications(); q.reload() }}>
              <Bell size={17} />{unread > 0 && <span>{unread}</span>}
            </button>
            <div className="student-profile-menu" ref={profileMenuRef}>
              <button className="student-avatar-button" type="button" aria-expanded={profileMenu} onClick={() => setProfileMenu(open => !open)}>
                <span className="student-avatar">{me.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}</span><ChevronDown size={13} />
              </button>
              {profileMenu && <div className="student-menu">
                <p>{me.name}</p>
                <button type="button" onClick={() => { setProfileMenu(false); setModal({ type: 'phone' }) }}><Pencil size={14} /> Edit profile</button>
                <button type="button" onClick={async () => { await api.logout(); go('/') }}>Log out</button>
              </div>}
            </div>
          </div>
        </Header>
      ) : <OfficeHeader user={me} />}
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
                ].map(({ label, value, Icon, tone }) => <button key={label} className="student-stat" type="button" onClick={() => setFilter(label === 'Completed' ? 'Collected' : label)}>
                  <span className={`student-stat-icon ${tone}`}><Icon size={15} /></span><b>{value}</b><span>{label}</span>
                </button>)}
              </section>
              <section className="student-documents">
                <h2>Apply for a document</h2>
                <div className="student-document-grid">{Object.entries(api.TYPES).map(([type, days], i) => { const Icon = icons[i]; return <button key={type} className="student-document" type="button" onClick={() => setModal({ type: 'apply', doc: type, days })}>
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
                <button className="student-edit-profile" type="button" onClick={() => setModal({ type: 'phone' })}><Pencil size={12} /> Edit profile</button>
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
                {me.role !== 'admin' && <span>Open <b>{requests.filter(r => r.stage >= 0 && r.stage < 3).length}</b></span>}
              </div>
            </div>
            <span className="office-ring office-ring-large" aria-hidden="true" />
            <span className="office-ring office-ring-small" aria-hidden="true" />
          </section>
          <p role="status" className="office-toast">{toast}</p>
          {me.role !== 'admin' && (
            <section className="office-summary" aria-label="Request summary">
              {[
                { label: 'Requested', value: count('Requested'), Icon: Inbox, tone: 'blue' },
                { label: 'Processing', value: count('Processing'), Icon: Sun, tone: 'orange' },
                { label: 'Ready for Pickup', value: count('Ready for Pickup'), Icon: PackageCheck, tone: 'teal' },
                { label: 'Collected', value: count('Collected'), Icon: CircleCheck, tone: 'green' },
                { label: 'Rejected', value: count('Rejected'), Icon: CircleX, tone: 'red' },
              ].map(({ label, value, Icon, tone }) => <button key={label} className="office-summary-card" type="button" aria-pressed={filter === label} onClick={() => setFilter(label)}>
                <span className={`office-summary-icon ${tone}`}><Icon size={15} strokeWidth={1.8} /></span>
                <b>{value}</b>
                <span className="office-summary-label">{label}</span>
              </button>)}
            </section>
          )}
          {me.role === 'admin' ? (
            <section className="admin-launch-grid" aria-label="Administration modules">
              {[
                {
                  label: 'Departments',
                  description: 'Manage departments',
                  Icon: Building2,
                  to: '/office/departments',
                },
                {
                  label: 'Staff',
                  description: 'Manage staff profiles',
                  Icon: Users,
                  to: '/office/staff',
                },
                {
                  label: 'Student',
                  description: 'Manage student accounts',
                  Icon: GraduationCap,
                  to: '/office/students',
                },
                {
                  label: 'Document',
                  description: 'Review document requests',
                  Icon: FileText,
                  to: '/office/documents',
                },

                  {
                  label: 'Student Applications',
                  description: 'View and manage student applications',
                  Icon: ClipboardCheck,
                  to: '/office/applications',
                },
                {
                  label: 'Issued Documents',
                  description: 'View and manage issued documents',
                  Icon: PackageCheck,
                  to: '/office/issued-documents',
                },


              ].map(({ label, description, Icon, to }) => (
                <Link key={label} className="admin-launch-card" to={to}>
                  <span className="admin-launch-icon"><Icon size={22} aria-hidden="true" /></span>
                  <span className="admin-launch-copy">
                    <b>{label}</b>
                    <small>{description}</small>
                  </span>
                </Link>
              ))}
            </section>
          ) : (
            <div className="office-content-grid">
              <section className="office-requests">
                <div className="office-requests-heading">
                  <h2>Document requests</h2>
                </div>
                <div className="office-controls">
                  <label className="office-search">
                    <Search size={20} aria-hidden="true" />
                    <input type="search" aria-label="Search requests" placeholder="Search by name, PRN or reference" value={query} onChange={e => setQuery(e.target.value)} />
                  </label>
                </div>
                <nav className="office-filters" aria-label="Filter document requests">
                  {names.map(name => <button key={name} className={filter === name ? 'active' : ''} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}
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
                    {s.approved < 3 && api.ROLES[s.approved] === me.role && <button className="btn p sm mt-1" type="button" onClick={async () => { await api.approve(s.prn); done(s.name + ' approved') }}>Approve as {api.ROLES[s.approved] === 'hod' ? 'HOD' : api.ROLES[s.approved][0].toUpperCase() + api.ROLES[s.approved].slice(1)}</button>}
                  </div>)}
                </section>
              </aside>
            </div>
          )}
        </main>
      )}
      {modal?.type === 'apply' && <Modal title={'Apply for ' + modal.doc} onClose={close}><p className="mb-3">Usually ready in {modal.days} working days.</p><Form label="Send request" fields={[['purpose', 'Purpose', { minLength: 3, defaultValue: modal.prefillPurpose ?? '' }]]} submit={async d => { await api.create({ type: modal.doc, ...d }); await done('Request sent') }} /></Modal>}
      {modal?.type === 'reject' && <Modal title={'Reject ' + modal.r.ref} onClose={close}><Form label="Reject request" fields={[['reason', 'Reason the student will see', { minLength: 3 }]]} submit={async d => { await api.reject({ ref: modal.r.ref, ...d }); await done('Request rejected') }} /></Modal>}
      {modal?.type === 'collect' && <Modal title="Verify pickup OTP" onClose={close}><p className="mb-3">{modal.r.type} for {modal.r.name}. Ask the student for the code.</p><OtpBoxes submit={async otp => { await api.collect({ ref: modal.r.ref, otp }); await done('Marked as collected') }} /></Modal>}
      {modal?.type === 'phone' && <Modal title="Edit profile" onClose={close}><Form label="Save profile" fields={[['phone', 'Phone', { type: 'tel', pattern: '[+0-9 ]{10,16}', defaultValue: me.phone }]]} submit={async d => { await api.updatePhone(d); await done('Phone saved') }} /></Modal>}
      {modal?.type === 'details' && <Modal title={modal.r.type} onClose={close}><p>{modal.r.ref}, requested {modal.r.date}</p><p>Status: <b>{status(modal.r)}</b></p><p>Purpose: {modal.r.purpose}</p>{modal.r.otp && <p>OTP: <b>{modal.r.otp}</b></p>}</Modal>}
      {modal?.type === 'notes' && <Modal title="Notifications" onClose={close}>{notes.length ? notes.map((n, i) => <p key={i} className="border-b border-(--line) py-2">{n.text}</p>) : <p>Nothing new yet.</p>}</Modal>}
    </>
  )
}

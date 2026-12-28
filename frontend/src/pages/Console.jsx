// Student dashboard and office console share one screen, switched by role.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Building2, FileText, GraduationCap, IdCard, Receipt, ClipboardCheck, Check, Clock, Activity, PackageCheck, CircleCheck, CircleX, Plus, ChevronDown, Pencil, Inbox, Sun, LogOut, Search, KeyRound, Users, Copy } from 'lucide-react'
import api from '../api'
import { Header, Modal, Form, useAsync } from '../components/ui'
import { useToast } from '../components/Toast'
import RequestCard, { status } from '../components/RequestCard'
import OtpBoxes from '../components/OtpBoxes'
import './student.css'

const icons = [FileText, GraduationCap, IdCard, Receipt, ClipboardCheck]
const isProfileId = value => /^[a-f\d]{24}$/i.test(value)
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

function AdminManagementModal({ initialTab = 'departments', onClose, onDone }) {
  const { showSuccess, showError, showWarning } = useToast()
  const [tab, setTab] = useState(initialTab)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [departments, setDepartments] = useState([])
  const [designations, setDesignations] = useState([])
  const [staff, setStaff] = useState([])
  const [staffHasLoaded, setStaffHasLoaded] = useState(false)
  const [studentsHaveLoaded, setStudentsHaveLoaded] = useState(false)
  const [showAddStaff, setShowAddStaff] = useState(false)
  const staffFilterInFlight = useRef(false)
  const staffStatusInFlight = useRef(new Set())
  const skipPageLoad = useRef(false)
  const [students, setStudents] = useState([])
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [designationFilter, setDesignationFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [departmentForm, setDepartmentForm] = useState({ name: '', code: '' })
  const [departmentEditId, setDepartmentEditId] = useState('')
  const [departmentDetails, setDepartmentDetails] = useState(null)
  const [departmentDetailsLoading, setDepartmentDetailsLoading] = useState(false)
  const [departmentCodeSearch, setDepartmentCodeSearch] = useState('')
  const [departmentSearchError, setDepartmentSearchError] = useState('')
  const [editProfile, setEditProfile] = useState(null)
  const [staffDetails, setStaffDetails] = useState(null)
  const [studentDetails, setStudentDetails] = useState(null)
  const [studentStatusConfirmation, setStudentStatusConfirmation] = useState(null)
  const [busy, setBusy] = useState(false)

  async function loadDepartmentOptions() {
    const result = await api.getDepartments()
    setDepartments(result.departments)
    setDesignations(result.designations)
  }

  async function fetchStaffById(staffProfileId, notify = false) {
    try {
      const profile = await api.getStaff(staffProfileId)
      if (!profile) {
        setStaff([])
        setPagination(null)
        setStaffHasLoaded(true)
        if (notify) showError('Staff member not found.')
        return null
      }

      setStaff([profile])
      setPagination(null)
      setStaffHasLoaded(true)
      if (notify) showSuccess('Staff details fetched successfully.')
      return profile
    } catch (err) {
      if (err.message?.toLowerCase().includes('not found')) {
        setStaff([])
        setPagination(null)
        setStaffHasLoaded(true)
        setError('')
        if (notify) showError('Staff member not found.')
      } else {
        setError(err.message)
        if (notify) showError('Failed to fetch staff details. Please try again.')
      }
      return null
    }
  }

  async function fetchStudentById(studentProfileId, notify = false) {
    try {
      const profile = await api.getStudent(studentProfileId)
      if (!profile) {
        setStudents([])
        setPagination(null)
        setStudentsHaveLoaded(true)
        if (notify) showWarning('No students found.')
        return null
      }

      setStudents([profile])
      setPagination(null)
      setStudentsHaveLoaded(true)
      if (notify) showSuccess('Student details fetched successfully.')
      return profile
    } catch (err) {
      setStudents([])
      setPagination(null)
      setStudentsHaveLoaded(true)
      if (err.message?.toLowerCase().includes('not found')) {
        setError('')
        if (notify) showWarning('No students found.')
      } else {
        setError(err.message)
        if (notify) showError('Failed to fetch student details.')
      }
      return null
    }
  }

  async function load(requestedPage = page, notifyEmptyStudents = false) {
    setLoading(true)
    setError('')
    try {
      await loadDepartmentOptions()
      if (tab === 'staff') {
        const staffSearch = search.trim()
        if (isProfileId(staffSearch)) {
          await fetchStaffById(staffSearch)
          return
        }

        const result = await api.getStaffList({
          page: requestedPage,
          limit: 10,
          search,
          departmentId: departmentFilter,
          designation: designationFilter,
        })
        setStaff(result.staff)
        setPagination(result.pagination)
        setStaffHasLoaded(true)
      } else if (tab === 'students') {
        const studentSearch = search.trim()
        if (isProfileId(studentSearch)) {
          await fetchStudentById(studentSearch, notifyEmptyStudents)
          return
        }

        const result = await api.getStudentList({ page: requestedPage, limit: 10, search, departmentId: departmentFilter, currentYear: yearFilter })
        setStudents(result.students)
        setPagination(result.pagination)
        setStudentsHaveLoaded(true)
        if (notifyEmptyStudents && result.students.length === 0) {
          showWarning('No students found.')
        }
      } else {
        setPagination(null)
      }
    } catch (err) {
      setError(err.message)
      if (tab === 'students') showError('Failed to fetch students.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (skipPageLoad.current) {
      skipPageLoad.current = false
      return
    }
    load()
  }, [tab, page])

  async function refreshStaffAfterAdd() {
    if (page !== 1) {
      skipPageLoad.current = true
      setPage(1)
    }
    await load(1)
  }

  async function applyManagementFilters(e) {
    e.preventDefault()
    if (tab === 'staff') {
      if (staffFilterInFlight.current) return
      staffFilterInFlight.current = true
      try {
        if (page !== 1) {
          skipPageLoad.current = true
          setPage(1)
        }
        const staffSearch = search.trim()
        if (isProfileId(staffSearch)) {
          setLoading(true)
          setError('')
          try {
            await fetchStaffById(staffSearch, true)
          } finally {
            setLoading(false)
          }
        } else {
          await load(1)
        }
      } finally {
        staffFilterInFlight.current = false
      }
      return
    }

    if (tab === 'students') {
      if (page !== 1) {
        skipPageLoad.current = true
        setPage(1)
      }
      await load(1, true)
      return
    }

    setPage(1)
    load()
  }

  async function submitDepartment(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const isUpdate = Boolean(departmentEditId)
    try {
      if (isUpdate) {
        await api.updateDepartment(departmentEditId, departmentForm)
        showSuccess('Department updated successfully.')
      } else {
        await api.createDepartment(departmentForm)
        showSuccess('Department added successfully.')
      }
      setDepartmentEditId('')
      setDepartmentForm({ name: '', code: '' })
      setDepartmentDetails(null)
      await load()
      onDone(isUpdate ? 'Department updated successfully.' : 'Department added successfully.')
    } catch (err) {
      setError(err.message)
      showError(err.message || 'Department operation failed.')
    } finally {
      setBusy(false)
    }
  }

  async function editDepartment(departmentId) {
    setBusy(true)
    setError('')
    try {
      const department = await api.getDepartment(departmentId)
      setDepartmentEditId(department._id ?? departmentId)
      setDepartmentForm({ name: department.name, code: department.code })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function searchDepartmentByCode(e) {
    e.preventDefault()
    setDepartmentSearchError('')
    setDepartmentDetails(null)

    const code = departmentCodeSearch.trim()
    if (!code) {
      setDepartmentSearchError('Please enter department code')
      showWarning('Please enter department code')
      return
    }

    setDepartmentDetailsLoading(true)
    setError('')
    try {
      const result = await api.getDepartments()
      setDepartments(result.departments)
      setDesignations(result.designations)

      const matchedDepartment = result.departments.find(department =>
        String(department.code || '').trim().toLowerCase() === code.toLowerCase()
      )

      if (!matchedDepartment) {
        setDepartmentSearchError('Department not found')
        showError('Department not found.')
        return
      }

      const departmentId = matchedDepartment._id ?? matchedDepartment.id
      if (!departmentId) {
        setDepartmentSearchError('Department not found')
        showError('Department not found.')
        return
      }

      const department = await api.getDepartment(departmentId)
      setDepartmentDetails(department)
      setDepartmentSearchError('')
      showSuccess('Department details fetched successfully.')
    } catch (err) {
      setDepartmentSearchError('Failed to fetch department details.')
      showError('Failed to fetch department details. Please try again.')
    } finally {
      setDepartmentDetailsLoading(false)
    }
  }

  async function setDepartmentStatus(department, isActive) {
    setBusy(true)
    setError('')
    try {
      await api.updateDepartment(department._id, { activityStatus: isActive })
      setDepartmentDetails(null)
      await load()
      if (isActive) showSuccess('Department activated successfully.')
      else showSuccess('Department deactivated successfully.')
      onDone(isActive ? 'Department activated successfully.' : 'Department deactivated successfully.')
    } catch (err) {
      setError(err.message)
      showError(err.message || 'Department status update failed.')
    } finally {
      setBusy(false)
    }
  }

  async function editStaff(staffProfileId) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const staff = await api.getStaff(staffProfileId)
      if (!staff) throw new Error('Staff member not found.')
      setEditProfile({ type: 'staff', item: staff })
      showSuccess('Staff details fetched successfully.')
    } catch (err) {
      setError(err.message)
      showError(
        err.message?.toLowerCase().includes('not found')
          ? 'Staff member not found.'
          : 'Failed to fetch staff details. Please try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  async function viewStaff(staffProfileId) {
    if (busy) return
    setBusy(true)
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
    } finally {
      setBusy(false)
    }
  }

  async function viewStudent(studentProfileId) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const student = await api.getStudent(studentProfileId)
      if (!student) throw new Error('Student not found.')
      setStudentDetails(student)
      showSuccess('Student details fetched successfully.')
    } catch (err) {
      setError(err.message)
      showError('Failed to fetch student details.')
    } finally {
      setBusy(false)
    }
  }

  async function editStudent(studentProfileId) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const student = await api.getStudent(studentProfileId)
      if (!student) throw new Error('Student not found.')
      setEditProfile({ type: 'student', item: student })
      showSuccess('Student details fetched successfully.')
    } catch (err) {
      setError(err.message)
      showError('Failed to fetch student details.')
    } finally {
      setBusy(false)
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

  async function setProfileStatus(type, item, isActive) {
    if (type === 'student') {
      setStudentStatusConfirmation({ item, isActive })
      return
    }

    if (type === 'staff') {
      if (staffStatusInFlight.current.has(item._id)) return
      staffStatusInFlight.current.add(item._id)
      setBusy(true)
      setError('')
      try {
        await api.setStaffStatus(item._id, isActive)
        setStaff(current => current.map(staffMember =>
          staffMember._id === item._id
            ? { ...staffMember, isActive }
            : staffMember
        ))
        await load()
        showSuccess(isActive ? 'Staff activated successfully.' : 'Staff deactivated successfully.')
      } catch (err) {
        setError(err.message)
        showError(isActive ? 'Failed to activate staff.' : 'Failed to deactivate staff.')
      } finally {
        staffStatusInFlight.current.delete(item._id)
        setBusy(false)
      }
      return
    }
  }

  async function confirmStudentStatusChange() {
    if (!studentStatusConfirmation || busy) return
    const { item, isActive } = studentStatusConfirmation
    setBusy(true)
    setError('')
    try {
      await api.setStudentStatus(item._id, isActive)
      setStudentStatusConfirmation(null)
      setStudents(current => current.map(student =>
        student._id === item._id ? { ...student, isActive } : student
      ))
      await load()
      showSuccess(isActive ? 'Student activated successfully.' : 'Student deactivated successfully.')
    } catch (err) {
      setError(err.message)
      showError(isActive ? 'Failed to activate student.' : 'Failed to deactivate student.')
    } finally {
      setBusy(false)
    }
  }

  async function submitProfileEdit(e) {
    e.preventDefault()
    const form = e.currentTarget
    if (!form.reportValidity()) {
      const invalidEmail = form.querySelector('input[type="email"]:invalid')
      showWarning(invalidEmail ? 'Please enter a valid email address.' : 'Please fill in all required fields.')
      return
    }

    setBusy(true)
    setError('')
    const fields = Object.fromEntries(new FormData(form))
    ;['currentYear', 'admissionYear', 'passoutYear'].forEach(key => {
      if (fields[key]) fields[key] = Number(fields[key])
    })
    try {
      if (editProfile.type === 'staff') {
        const staffFields = ['name', 'email', 'phone', 'departmentId', 'designation']
        const changedFields = Object.fromEntries(staffFields
          .map(field => [field, String(fields[field] ?? '').trim()])
          .filter(([field, value]) => value !== String(editProfile.item[field] ?? '')))
        if (!Object.keys(changedFields).length) {
          setError('No changes to save.')
          return
        }

        const updatedStaff = await api.updateStaff(editProfile.item._id, changedFields)
        if (updatedStaff) {
          setStaff(current => current.map(staffMember =>
            staffMember._id === editProfile.item._id ? updatedStaff : staffMember
          ))
        }
        showSuccess('Staff updated successfully.')
      } else {
        const studentFields = ['name', 'email', 'phone', 'prn', 'departmentId', 'currentYear', 'admissionYear', 'passoutYear']
        const changedFields = Object.fromEntries(studentFields
          .map(field => {
            const value = ['currentYear', 'admissionYear', 'passoutYear'].includes(field)
              ? Number(fields[field])
              : String(fields[field] ?? '').trim()
            return [field, value]
          })
          .filter(([field, value]) => String(value) !== String(editProfile.item[field] ?? '')))
        if (!Object.keys(changedFields).length) {
          setError('No changes to save.')
          return
        }
        await api.updateStudent(editProfile.item._id, changedFields)
        showSuccess('Student updated successfully.')
      }
      setEditProfile(null)
      await load()
    } catch (err) {
      setError(err.message)
      if (editProfile.type === 'staff') showError('Failed to update staff.')
      else showError('Failed to update student.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Administration" onClose={onClose}>
      <nav className="office-filters mb-3" aria-label="Current administration section">
        <button type="button" className="admin-current-section" aria-current="page">
          <span className="admin-current-section-icon" aria-hidden="true">
            {tab === 'departments' ? <Building2 size={18} /> : tab === 'staff' ? <Users size={18} /> : <GraduationCap size={18} />}
          </span>
          <span className="admin-current-section-copy">
            <small>Active section</small>
            <strong>{tab[0].toUpperCase() + tab.slice(1)}</strong>
          </span>
        </button>
      </nav>
      {error && <p role="alert" className="font-semibold text-(--red)">{error}</p>}
      {loading ? <p role="status">Loading…</p> : (
        <div className="grid gap-3">
          {tab === 'departments' && (
            <>
              {departmentDetailsLoading && <p role="status">Loading department details…</p>}
              <form onSubmit={submitDepartment} className="grid gap-3">
                <label className="grid gap-1 text-sm font-semibold">Department name<input value={departmentForm.name} onChange={e => setDepartmentForm(current => ({ ...current, name: e.target.value }))} required /></label>
                <label className="grid gap-1 text-sm font-semibold">Department code<input value={departmentForm.code} onChange={e => setDepartmentForm(current => ({ ...current, code: e.target.value }))} required /></label>
                <button className="btn p justify-center" disabled={busy}>
                  {busy ? 'Please wait…' : departmentEditId ? 'Update department' : 'Add department'}
                </button>
              </form>
              <form onSubmit={searchDepartmentByCode} className="grid gap-2">
                <input
                  type="search"
                  value={departmentCodeSearch}
                  onChange={e => setDepartmentCodeSearch(e.target.value)}
                  placeholder="Enter department code"
                  aria-label="Department code"
                />
                <button className="btn p justify-center" type="submit" disabled={departmentDetailsLoading}>
                  {departmentDetailsLoading ? 'Loading…' : 'View Department'}
                </button>
              </form>
              {departmentSearchError && <p role="alert" className="font-semibold text-(--red)">{departmentSearchError}</p>}
              {departmentDetails && (
                <div className="office-staff-member">
                  <p className="text-(--muted)">
                    Department ID: {departmentDetails._id ?? departmentDetails.id}<br />
                    Department name: {departmentDetails.name}<br />
                    Department code: {departmentDetails.code}<br />
                    Status: <StatusBadge isActive={departmentDetails.isActive !== false} />
                  </p>
                </div>
              )}
              {departments.map(department => (
                <div key={department._id} className="office-staff-member">
                  <div className="admin-staff-card-heading">
                    <div>
                      <b>{department.name}</b> <span className="text-(--muted)">({department.code})</span>
                    </div>
                    <StatusBadge isActive={department.isActive !== false} />
                  </div>
                  <div className="mt-1 flex gap-2">
                    <button className="btn g sm" type="button" disabled={busy} onClick={() => editDepartment(department._id)}>Edit</button>
                    <button className="btn p sm" type="button" disabled={busy} onClick={() => setDepartmentStatus(department, department.isActive === false)}>
                      {department.isActive === false ? 'Activate' : 'Deactivate'}
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}

          {tab === 'staff' && (
            <div className="office-staff-heading">
              <div>
                <h3>Staff members</h3>
                <p>Manage staff profiles and invitations.</p>
              </div>
              <button className="btn p sm" type="button" onClick={() => setShowAddStaff(true)}>
                Add Staff Member
              </button>
            </div>
          )}

          {tab !== 'departments' && (
            <form onSubmit={applyManagementFilters} className="grid gap-2">
              <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search" aria-label="Search" />
              <select value={departmentFilter} onChange={e => setDepartmentFilter(e.target.value)}><option value="">All departments</option>{departments.map(department => <option key={department._id} value={department._id}>{department.name}</option>)}</select>
              {tab === 'staff' ? (
                <select value={designationFilter} onChange={e => setDesignationFilter(e.target.value)} aria-label="Filter by designation">
                  <option value="">All designations</option>
                  {designations.map(designation => (
                    <option key={designation.value ?? designation} value={designation.value ?? designation}>
                      {designation.label ?? designation}
                    </option>
                  ))}
                </select>
              ) : (
                <select value={yearFilter} onChange={e => setYearFilter(e.target.value)}>
                  <option value="">All years</option>
                  {[1, 2, 3, 4, 5, 6].map(year => <option key={year} value={year}>Year {year}</option>)}
                </select>
              )}
              <button className="btn p sm w-full justify-center text-center" type="submit" disabled={loading}>Apply filters</button>
            </form>
          )}

          {tab === 'staff' && (staff.length ? staff.map(item => (
            <div key={item._id} className="office-staff-member admin-staff-card">
              <div className="admin-staff-card-heading">
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="admin-staff-designation">{item.designation || 'Staff'}</p>
                </div>
                <StatusBadge isActive={Boolean(item.isActive)} />
              </div>
              <div className="admin-staff-actions">
                <button className="btn g sm" type="button" disabled={busy} onClick={() => viewStaff(item._id)}>View</button>
                <button className="btn g sm" type="button" disabled={busy} onClick={() => editStaff(item._id)}>Edit</button>
                <button className="btn p sm" type="button" disabled={busy} onClick={() => setProfileStatus('staff', item, !item.isActive)}>{item.isActive ? 'Deactivate' : 'Activate'}</button>
              </div>
              {editProfile?.type === 'staff' && editProfile.item._id === item._id && (
                <form onSubmit={submitProfileEdit} className="mt-3 grid gap-2">
                  <label className="grid gap-1 text-sm font-semibold">Name<input name="name" defaultValue={editProfile.item.name} required /></label>
                  <label className="grid gap-1 text-sm font-semibold">Email<input name="email" type="email" defaultValue={editProfile.item.email} required /></label>
                  <label className="grid gap-1 text-sm font-semibold">Phone<input name="phone" defaultValue={editProfile.item.phone} pattern="[0-9]{10}" title="Enter exactly 10 digits" required /></label>
                  <label className="grid gap-1 text-sm font-semibold">Department<select name="departmentId" defaultValue={editProfile.item.departmentId || ''} required>{departments.map(department => <option key={department._id} value={department._id}>{department.name}</option>)}</select></label>
                  <label className="grid gap-1 text-sm font-semibold">Designation<select name="designation" defaultValue={editProfile.item.designation || ''} required>{designations.map(designation => <option key={designation.value ?? designation} value={designation.value ?? designation}>{designation.label ?? designation}</option>)}</select></label>
                  <div className="flex gap-2"><button className="btn p" disabled={busy || loading}>Update Staff</button><button className="btn g" type="button" onClick={() => setEditProfile(null)}>Cancel</button></div>
                </form>
              )}
            </div>
          )) : staffHasLoaded && <p className="text-sm text-(--muted)">No staff members found</p>)}

          {tab === 'students' && students.map(item => (
            <div key={item._id} className="office-staff-member admin-staff-card admin-student-card">
              <div className="admin-staff-card-heading">
                <div>
                  <p className="font-semibold">{item.name || 'Not available'}</p>
                  <p className="admin-staff-designation">{item.prn || 'Not available'}</p>
                </div>
                <StatusBadge isActive={Boolean(item.isActive)} />
              </div>
              <div className="admin-staff-actions">
                <button className="btn g sm" type="button" disabled={busy} onClick={() => viewStudent(item._id)}>View</button>
                <button className="btn g sm" type="button" disabled={busy} onClick={() => editStudent(item._id)}>Edit</button>
                <button className="btn p sm" type="button" disabled={busy} onClick={() => setProfileStatus('student', item, !item.isActive)}>{item.isActive ? 'Deactivate' : 'Activate'}</button>
              </div>
              {editProfile?.type === 'student' && editProfile.item._id === item._id && (
                <form onSubmit={submitProfileEdit} className="mt-3 grid gap-2" noValidate>
                  <label className="grid gap-1 text-sm font-semibold">Name<input name="name" defaultValue={item.name} required /></label>
                  <label className="grid gap-1 text-sm font-semibold">Email<input name="email" type="email" defaultValue={item.email} required /></label>
                  <label className="grid gap-1 text-sm font-semibold">Phone<input name="phone" defaultValue={item.phone} required /></label>
                  <label className="grid gap-1 text-sm font-semibold">PRN<input name="prn" defaultValue={item.prn} required /></label>
                  <label className="grid gap-1 text-sm font-semibold">Department<select name="departmentId" defaultValue={item.departmentId || ''}>{departments.map(department => <option key={department._id} value={department._id}>{department.name}</option>)}</select></label>
                  <label className="grid gap-1 text-sm font-semibold">Current year<input name="currentYear" type="number" min="1" max="6" defaultValue={item.currentYear} required /></label>
                  <label className="grid gap-1 text-sm font-semibold">Admission year<input name="admissionYear" type="number" min="2000" defaultValue={item.admissionYear} required /></label>
                  <label className="grid gap-1 text-sm font-semibold">Passout year<input name="passoutYear" type="number" min="2000" defaultValue={item.passoutYear} required /></label>
                  <div className="flex gap-2"><button className="btn p" disabled={busy}>Save</button><button className="btn g" type="button" onClick={() => setEditProfile(null)}>Cancel</button></div>
                </form>
              )}
            </div>
          ))}
          {tab === 'students' && !students.length && studentsHaveLoaded && (
            <p className="text-sm text-(--muted)">No students found.</p>
          )}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <button className="btn g sm" type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button>
              <span className="text-sm">Page {pagination.currentPage} of {pagination.totalPages}</span>
              <button className="btn g sm" type="button" disabled={page >= pagination.totalPages} onClick={() => setPage(value => value + 1)}>Next</button>
            </div>
          )}
        </div>
      )}
      {showAddStaff && tab === 'staff' && (
        <AddStaffModal
          onClose={() => setShowAddStaff(false)}
          onDone={() => setShowAddStaff(false)}
          onStaffAdded={refreshStaffAfterAdd}
        />
      )}
      {staffDetails && (
        <Modal title="Staff details" onClose={() => setStaffDetails(null)}>
          <div className="admin-student-detail-modal">
            <div className="admin-student-details-heading">
              <div>
                <h3>{staffDetails.name || 'Not available'}</h3>
                <p>{staffDetails.designation || 'Not available'}</p>
              </div>
              <StatusBadge isActive={Boolean(staffDetails.isActive)} />
            </div>
            <dl className="admin-staff-details">
              <div className="admin-student-id-row">
                <dt>Staff ID</dt>
                <dd>
                  <span>{staffDetails._id || 'Not available'}</span>
                  {staffDetails._id && (
                    <button className="admin-copy-id" type="button" aria-label="Copy Staff ID" onClick={() => copyProfileId(staffDetails._id, 'Staff')}>
                      <Copy size={14} aria-hidden="true" />
                    </button>
                  )}
                </dd>
              </div>
              {staffDetails.employeeId && <div><dt>Employee ID</dt><dd>{staffDetails.employeeId}</dd></div>}
              <div><dt>Email</dt><dd>{staffDetails.email || 'Not available'}</dd></div>
              <div><dt>Phone</dt><dd>{staffDetails.phone || 'Not available'}</dd></div>
              <div><dt>Department</dt><dd>{staffDetails.branch || 'Not available'}</dd></div>
            </dl>
          </div>
        </Modal>
      )}
      {studentDetails && (
        <Modal title="Student details" onClose={() => setStudentDetails(null)}>
          <div className="admin-student-detail-modal">
            <div className="admin-student-details-heading">
              <div>
                <h3>{studentDetails.name || 'Not available'}</h3>
                <p>{studentDetails.prn || 'Not available'}</p>
              </div>
              <StatusBadge isActive={Boolean(studentDetails.isActive)} />
            </div>
            <dl className="admin-staff-details">
              <div className="admin-student-id-row">
                <dt>Student ID</dt>
                <dd>
                  <span>{studentDetails._id || 'Not available'}</span>
                  {studentDetails._id && (
                    <button className="admin-copy-id" type="button" aria-label="Copy Student ID" onClick={() => copyProfileId(studentDetails._id, 'Student')}>
                      <Copy size={14} aria-hidden="true" />
                    </button>
                  )}
                </dd>
              </div>
              <div><dt>Email</dt><dd>{studentDetails.email || 'Not available'}</dd></div>
              <div><dt>Phone</dt><dd>{studentDetails.phone || 'Not available'}</dd></div>
              <div><dt>Department</dt><dd>{studentDetails.branch || 'Not available'}</dd></div>
              <div><dt>Current year</dt><dd>{studentDetails.currentYear ?? 'Not available'}</dd></div>
              <div><dt>Admission year</dt><dd>{studentDetails.admissionYear ?? 'Not available'}</dd></div>
              <div><dt>Passout year</dt><dd>{studentDetails.passoutYear ?? 'Not available'}</dd></div>
              {(studentDetails.semester !== undefined || studentDetails.division !== undefined) && (
                <>
                  <div><dt>Semester</dt><dd>{studentDetails.semester ?? 'Not available'}</dd></div>
                  <div><dt>Division</dt><dd>{studentDetails.division ?? 'Not available'}</dd></div>
                </>
              )}
            </dl>
          </div>
        </Modal>
      )}
      {studentStatusConfirmation && (
        <Modal
          title={studentStatusConfirmation.isActive ? 'Activate Student' : 'Deactivate Student'}
          onClose={() => setStudentStatusConfirmation(null)}
        >
          <div className="grid gap-4">
            <p>
              Are you sure you want to {studentStatusConfirmation.isActive ? 'activate' : 'deactivate'} this student?
            </p>
            <div className="admin-staff-actions">
              <button className="btn g sm" type="button" disabled={busy} onClick={() => setStudentStatusConfirmation(null)}>
                Cancel
              </button>
              <button className="btn p sm" type="button" disabled={busy} onClick={confirmStudentStatusChange}>
                {busy ? 'Please wait…' : studentStatusConfirmation.isActive ? 'Activate' : 'Deactivate'}
              </button>
            </div>
          </div>
        </Modal>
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
  if (q.error) return <p className="p-10" role="alert">{q.error} <button className="btn g" onClick={q.reload}>Try again</button></p>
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
              ].map(({ label, value, Icon, tone }) => <button key={label} className="office-summary-card" aria-pressed={filter === label} onClick={() => setFilter(label)}>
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
                  onClick: () => setModal({ type: 'adminManagement', tab: 'departments' }),
                },
                {
                  label: 'Staff',
                  description: 'Manage staff profiles',
                  Icon: Users,
                  onClick: () => setModal({ type: 'adminManagement', tab: 'staff' }),
                },
                {
                  label: 'Student',
                  description: 'Manage student accounts',
                  Icon: GraduationCap,
                  onClick: () => setModal({ type: 'adminManagement', tab: 'students' }),
                },
                {
                  label: 'Document',
                  description: 'Review document requests',
                  Icon: FileText,
                  onClick: () => setModal({ type: 'documents' }),
                },
              ].map(({ label, description, Icon, onClick }) => (
                <button key={label} type="button" className="admin-launch-card" onClick={onClick}>
                  <span className="admin-launch-icon"><Icon size={22} aria-hidden="true" /></span>
                  <span className="admin-launch-copy">
                    <b>{label}</b>
                    <small>{description}</small>
                  </span>
                </button>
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
                    {s.approved < 3 && api.ROLES[s.approved] === me.role && <button className="btn p sm mt-1" onClick={async () => { await api.approve(s.prn); done(s.name + ' approved') }}>Approve as {api.ROLES[s.approved] === 'hod' ? 'HOD' : api.ROLES[s.approved][0].toUpperCase() + api.ROLES[s.approved].slice(1)}</button>}
                  </div>)}
                </section>
              </aside>
            </div>
          )}
        </main>
      )}
      {modal?.type === 'documents' && (
        <Modal title="Documents" onClose={close}>
          <div className="grid gap-3">
            {requests.length
              ? requests.map(request => (
                <RequestCard key={request.ref} r={request} user={me} act={act} />
              ))
              : <p className="text-sm text-(--muted)">No document requests available.</p>}
          </div>
        </Modal>
      )}
      {modal?.type === 'apply' && <Modal title={'Apply for ' + modal.doc} onClose={close}><p className="mb-3">Usually ready in {modal.days} working days.</p><Form label="Send request" fields={[['purpose', 'Purpose', { minLength: 3, defaultValue: modal.prefillPurpose ?? '' }]]} submit={async d => { await api.create({ type: modal.doc, ...d }); await done('Request sent') }} /></Modal>}
      {modal?.type === 'reject' && <Modal title={'Reject ' + modal.r.ref} onClose={close}><Form label="Reject request" fields={[['reason', 'Reason the student will see', { minLength: 3 }]]} submit={async d => { await api.reject({ ref: modal.r.ref, ...d }); await done('Request rejected') }} /></Modal>}
      {modal?.type === 'collect' && <Modal title="Verify pickup OTP" onClose={close}><p className="mb-3">{modal.r.type} for {modal.r.name}. Ask the student for the code.</p><OtpBoxes submit={async otp => { await api.collect({ ref: modal.r.ref, otp }); await done('Marked as collected') }} /></Modal>}
      {modal?.type === 'adminManagement' && me.role === 'admin' && (
        <AdminManagementModal
          initialTab={modal.tab}
          onClose={close}
          onDone={async message => { await done(message) }}
        />
      )}
      {modal?.type === 'phone' && <Modal title="Edit profile" onClose={close}><Form label="Save profile" fields={[['phone', 'Phone', { type: 'tel', pattern: '[+0-9 ]{10,16}', defaultValue: me.phone }]]} submit={async d => { await api.updatePhone(d); await done('Phone saved') }} /></Modal>}
      {modal?.type === 'details' && <Modal title={modal.r.type} onClose={close}><p>{modal.r.ref}, requested {modal.r.date}</p><p>Status: <b>{status(modal.r)}</b></p><p>Purpose: {modal.r.purpose}</p>{modal.r.otp && <p>OTP: <b>{modal.r.otp}</b></p>}</Modal>}
      {modal?.type === 'notes' && <Modal title="Notifications" onClose={close}>{notes.length ? notes.map((n, i) => <p key={i} className="border-b border-(--line) py-2">{n.text}</p>) : <p>Nothing new yet.</p>}</Modal>}
    </>
  )
}

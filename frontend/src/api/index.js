// DATA-ACCESS LAYER — wired to the real backend.
// Base URL: VITE_API_BASE_URL (set in .env, e.g. https://campusdesk-seven.vercel.app/api)
// All functions are async and throw new Error(human message) on failure.
// Field shapes match the README_backend.md spec exactly.

const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

// ── constants the UI reads directly (unchanged from mock) ───────────
export const TYPES  = { Bonafide: 2, Transcript: 7, 'ID Card Reissue': 5, 'Fee Receipt Copy': 1, 'No-Dues': 3 }
export const STAGES = ['Requested', 'Processing', 'Ready for Pickup', 'Collected']
export const ROLES  = ['staff', 'hod', 'principal']

// ── shared fetch helper ─────────────────────────────────────────────
async function req(method, path, body) {
  const isFormData = body instanceof FormData
  const route = path.replace(/\/+$/, '') || '/'
  let url = `${BASE}${route}`

  if (method === 'GET' && body && typeof body === 'object' && !isFormData) {
    const params = new URLSearchParams()
    Object.entries(body).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
    })
    const query = params.toString()
    if (query) url += `?${query}`
  }

  const opts = {
    method,
    credentials: 'include',           // send / receive HTTP-only auth cookie
    headers: isFormData ? {} : { 'Content-Type': 'application/json' },
  }
  if (body !== undefined && method !== 'GET') {
    opts.body = isFormData ? body : JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(url, opts)
  } catch {
    throw new Error('Cannot reach the server. Check your connection.')
  }

  // 204 No Content — just return null
  if (res.status === 204) return null

  let json
  try { json = await res.json() } catch { json = {} }

  if (!res.ok) {
    throw new Error(
      json?.message ||
      json?.error   ||
      `Request failed (${res.status}).`
    )
  }

  // Backend wraps everything in { data, message, status }
  return json?.data !== undefined ? json.data : json
}

// ── normalise the user object from the backend ──────────────────────
function normaliseUser(raw) {
  if (!raw) return null
  const profile = raw.studentProfile || raw.staffProfile || raw.profile || {}
  const role = raw.role || raw.user?.role || raw.userId?.role ||
    profile.user?.role || profile.userId?.role
  if (!role) return null
  return {
    ...raw,
    name:  raw.name  || profile.name  || raw.email || 'User',
    role:  role.toLowerCase(),
    email: raw.email || '',
    prn:   raw.prn   || profile.prn   || '',
    phone: raw.phone || profile.phone || '',
    branch: raw.branch || profile.department?.name || profile.departmentId || '',
    year:   raw.year   || (profile.currentYear ? String(profile.currentYear) : ''),
    div:    raw.div    || '',
    approved: raw.approved ?? (profile.isActive ? 3 : 0),
  }
}

function userFromAuthResponse(response) {
  const user = response?.user || response?.data?.user || response?.data || response
  return normaliseUser(user)
}

function userFromProfile(profile) {
  if (!profile) return null
  const user = profile.user || profile.userId || {}
  const department = profile.department || profile.departmentId || {}
  return {
    ...profile,
    _id: profile._id,
    name: profile.name || user.name || '',
    email: user.email || profile.email || '',
    phone: profile.phone || '',
    prn: profile.prn || '',
    branch: department.name || department.code || '',
    departmentId: typeof department === 'object'
      ? department._id ?? department.id
      : department,
    currentYear: profile.currentYear,
    admissionYear: profile.admissionYear,
    passoutYear: profile.passoutYear,
    isActive: user.isActive ?? profile.isActive,
  }
}

// ── home route helper (used by Auth and Protected) ──────────────────
export const home = u => (u?.role === 'student' ? '/dashboard' : '/office')

// ── API surface ─────────────────────────────────────────────────────
const api = {
  TYPES,
  STAGES,
  ROLES,

  // ── Auth ─────────────────────────────────────────────────────────
  session: () => req('GET', '/auth/me').then(userFromAuthResponse).catch(() => null),

  login: async ({ email, password }) => {
    const raw = await req('POST', '/auth/signin', { email: email.trim().toLowerCase(), password })
    const user = userFromAuthResponse(raw)
    if (user) return user

    const authenticatedUser = await req('GET', '/auth/me').then(userFromAuthResponse)
    if (!authenticatedUser) {
      throw new Error('Unable to determine your account role. Please try again.')
    }
    return authenticatedUser
  },

  signup: d => req('POST', '/auth/signup/student', {
    email:         d.email.trim().toLowerCase(),
    password:      d.password,
    name:          d.name,
    phone:         d.phone,
    departmentId:  d.departmentId,
    prn:           d.prn,
    currentYear:   Number(d.currentYear),
    admissionYear: Number(d.admissionYear),
    passoutYear:   Number(d.passoutYear),
  }),

  logout: () => req('GET', '/auth/signout'),

  requestPasswordReset: ({ email }) =>
    req('POST', '/auth/request-reset-password-link', { email: email.trim().toLowerCase() }),

  resetPassword: ({ token, password, confirmPassword }) =>
    req('POST', '/auth/reset-password', { token, password, confirmPassword }),

  createPassword: ({ token, password, confirmPassword }) =>
    req('POST', '/auth/staff/create-password', { token, password, confirmPassword }),

  // ── Departments ──────────────────────────────────────────────────
  getDepartments: async () => {
    const response = await req('GET', '/department/')
    const data = response?.data ?? response

    if (!Array.isArray(data?.departments) || !Array.isArray(data?.designations)) {
      throw new Error('The department service returned an unexpected response.')
    }

    return { departments: data.departments, designations: data.designations }
  },

  getDepartment: async id => {
    const response = await req('GET', `/department/${id}`)
    const data = response?.data ?? response
    return data?.department ?? data
  },

  createDepartment: async ({ name, code }) => {
    const response = await req('POST', '/department/', {
      name: name.trim(),
      code: code.trim().toUpperCase(),
    })
    const data = response?.data ?? response
    return data?.department ?? data
  },

  updateDepartment: async (id, fields) => {
    const payload = { ...fields }
    if (typeof payload.name === 'string') payload.name = payload.name.trim()
    if (typeof payload.code === 'string') payload.code = payload.code.trim().toUpperCase()

    const response = await req('PUT', `/department/${id}`, payload)
    const data = response?.data ?? response
    return data?.department ?? data
  },

  // ── Staff ────────────────────────────────────────────────────────
  addStaff: d => req('POST', '/auth/signup/staff', {
    email:        d.email.trim().toLowerCase(),
    name:         d.name.trim(),
    phone:        d.phone,
    designation:  d.designation,
    departmentId: d.departmentId,
  }),

  getStaffProfile: async () => {
    const response = await req('GET', '/staff/me')
    const profile = response?.staff ?? response
    return profile ? userFromProfile(profile) : null
  },

  getStaffList: async (params = {}) => {
    const query = {}
    if (params.page) query.page = params.page
    if (params.limit) query.limit = params.limit
    if (params.search?.trim()) query.search = params.search.trim()
    if (params.departmentId) query.departmentId = params.departmentId
    if (params.designation) query.designation = params.designation
    if (params.isActive === 'true' || params.isActive === 'false' ||
        params.isActive === true || params.isActive === false) {
      query.isActive = String(params.isActive)
    }
    const response = await req('GET', '/staff/', query)
    if (!Array.isArray(response?.staff)) {
      throw new Error('The staff service returned an unexpected response.')
    }
    return {
      staff: response.staff.map(userFromProfile),
      pagination: response.pagination,
    }
  },

  getStaff: async id => {
    if (!id) throw new Error('Staff ID is required.')
    const response = await req('GET', `/staff/${id}`)
    const profile = response?.staff ?? response
    return profile ? userFromProfile(profile) : null
  },

  updateStaff: async (id, fields) => {
    if (!id) throw new Error('Staff ID is required.')
    const response = await req('PUT', `/staff/${id}`, fields)
    const profile = response?.staff ?? response
    return profile ? userFromProfile(profile) : null
  },

  setStaffStatus: async (id, isActive) => {
    if (!id) throw new Error('Staff ID is required.')
    if (typeof isActive !== 'boolean') {
      throw new Error('Staff status must be true or false.')
    }
    return req('PATCH', `/staff/${id}/status`, { isActive })
  },

  // ── Students ─────────────────────────────────────────────────────
  getStudentList: async (params = {}) => {
    const query = {}
    if (params.page) query.page = params.page
    if (params.limit) query.limit = params.limit
    if (params.search?.trim()) query.search = params.search.trim()
    if (params.departmentId) query.departmentId = params.departmentId
    if (params.currentYear) query.currentYear = params.currentYear
    if (params.isActive === true || params.isActive === false ||
        params.isActive === 'true' || params.isActive === 'false') {
      query.isActive = String(params.isActive)
    }
    const response = await req('GET', '/student/', query)
    return {
      students: (response.students || []).map(userFromProfile),
      pagination: response.pagination,
    }
  },

  getStudent: async id => {
    if (!id) throw new Error('Student ID is required.')
    const response = await req('GET', `/student/${id}`)
    const student = response?.student ?? response
    return student ? userFromProfile(student) : null
  },

  updateStudent: async (id, fields) => {
    if (!id) throw new Error('Student ID is required.')
    const response = await req('PUT', `/student/${id}`, fields)
    const student = response?.student ?? response
    return student ? userFromProfile(student) : null
  },

  setStudentStatus: async (id, isActive) => {
    if (!id) throw new Error('Student ID is required.')
    if (typeof isActive !== 'boolean') {
      throw new Error('Student status must be true or false.')
    }
    return req('PATCH', `/student/${id}/status`, { isActive })
  },

  // ── Documents & Field Types ──────────────────────────────────────
  getFieldTypes: async () => {
    const response = await req('GET', '/field-types')
    const data = response?.data ?? response
    const list = Array.isArray(data) ? data : (data?.fieldTypes || data?.fieldtypes || [])
    return list.filter(ft => ft && ft.isActive !== false)
  },

  getDocuments: async (params = {}) => {
    const query = {}
    if (typeof params === 'string') {
      if (params.trim()) query.search = params.trim()
    } else {
      if (params.page) query.page = params.page
      if (params.limit) query.limit = params.limit
      if (params.search?.trim()) query.search = params.search.trim()
      if (params.isActive === true || params.isActive === false ||
          params.isActive === 'true' || params.isActive === 'false') {
        query.isActive = String(params.isActive)
      }
    }
    const response = await req('GET', '/document', query)
    const data = response?.data ?? response
    return {
      documents: Array.isArray(data) ? data : (data?.documents || []),
      pagination: data?.pagination,
    }
  },

  getDocument: async id => {
    if (!id) throw new Error('Document ID is required.')
    const response = await req('GET', `/document/${id}`)
    const data = response?.data ?? response
    return data?.document ?? data
  },

  // Student: load dynamic form fields configured by Admin
  getDocumentForm: async id => {
    if (!id) throw new Error('Document ID is required.')
    const response = await req('GET', `/document/${id}/form`)
    const data = response?.data ?? response
    return data?.document ?? data
  },

  createDocument: async payload => {
    const response = await req('POST', '/document', payload)
    const data = response?.data ?? response
    return data?.document ?? data
  },

  setDocumentStatus: async (id, isActive) => {
    if (!id) throw new Error('Document ID is required.')
    if (typeof isActive !== 'boolean') {
      throw new Error('Document status must be true or false.')
    }
    return req('PATCH', `/document/${id}/status`, { isActive })
  },

  // ── Applications (Student, Staff, Admin) ─────────────────────────
  // Student: submit a new application (plain JSON when no files; FormData only when files are attached)
  submitApplication: async ({ documentId, deliveryMode, formData = {}, files = {} }) => {
    if (!documentId) throw new Error('Document ID is required.')
    if (!['SOFT_COPY', 'HARD_COPY'].includes(deliveryMode)) {
      throw new Error('Delivery mode must be SOFT_COPY or HARD_COPY.')
    }
    const fileEntries = Object.entries(files || {}).filter(([, file]) => file instanceof File)
    let body
    if (fileEntries.length > 0) {
      body = new FormData()
      body.append('documentId', documentId)
      body.append('deliveryMode', deliveryMode)
      body.append('formData', JSON.stringify(formData))
      fileEntries.forEach(([fieldKey, file]) => body.append(fieldKey, file))
    } else {
      body = { documentId, deliveryMode, formData }
    }
    const response = await req('POST', '/application', body)
    const data = response?.data ?? response
    return {
      application: data?.application ?? null,
      tasks: data?.tasks || [],
    }
  },

  // Student: list own submitted applications
  getMyApplications: async (params = {}) => {
    const query = {}
    if (params.page) query.page = params.page
    if (params.limit) query.limit = params.limit
    if (params.status) query.status = params.status
    const response = await req('GET', '/application/my', query)
    const data = response?.data ?? response
    return {
      applications: Array.isArray(data) ? data : (data?.applications || []),
      pagination: data?.pagination || null,
    }
  },

  // Student: cancel a pending application before any stage acts on it
  cancelApplication: async applicationId => {
    if (!applicationId) throw new Error('Application ID is required.')
    const response = await req('POST', `/application/${applicationId}/cancel`)
    const data = response?.data ?? response
    return data?.application ?? data
  },

  // Admin / Staff: list accessible applications
  getApplications: async (params = {}) => {
    const query = {}
    if (params.page) query.page = params.page
    if (params.limit) query.limit = params.limit
    if (params.status) query.status = params.status
    if (params.documentId) query.documentId = params.documentId
    if (params.taskStatus) query.taskStatus = params.taskStatus

    const response = await req('GET', '/application', query)
    const data = response?.data ?? response
    return {
      applications: Array.isArray(data) ? data : (data?.applications || []),
      pagination: data?.pagination || null,
    }
  },

  getApplicationById: async id => {
    if (!id) throw new Error('Application ID is required.')
    const response = await req('GET', `/application/${id}`)
    const data = response?.data ?? response
    return data?.application ?? data
  },

  getApplicationTasks: async id => {
    if (!id) throw new Error('Application ID is required.')
    const response = await req('GET', `/application/${id}/tasks`)
    const data = response?.data ?? response
    return data?.tasks || []
  },

  getApplicationHistory: async id => {
    if (!id) throw new Error('Application ID is required.')
    const response = await req('GET', `/application/${id}/history`)
    const data = response?.data ?? response
    return data?.history || []
  },

  // ── Approval Tasks (Staff / Admin) ───────────────────────────────
  // List pending or completed tasks routed to the logged-in user
  getMyApprovalTasks: async (params = {}) => {
    const query = {}
    if (params.page) query.page = params.page
    if (params.limit) query.limit = params.limit
    if (params.status) query.status = params.status
    const response = await req('GET', '/approval-tasks/my', query)
    const data = response?.data ?? response
    return {
      tasks: Array.isArray(data) ? data : (data?.tasks || []),
      pagination: data?.pagination || null,
    }
  },

  // Open full student form & uploaded ID proof details for one task
  getApprovalTaskById: async taskId => {
    if (!taskId) throw new Error('Task ID is required.')
    const response = await req('GET', `/approval-tasks/${taskId}`)
    const data = response?.data ?? response
    return data?.task ?? data
  },

  // Approve current stage (remarks optional)
  approveTask: async (taskId, remarks = '') => {
    if (!taskId) throw new Error('Task ID is required.')
    const trimmed = typeof remarks === 'string' ? remarks.trim() : ''
    return req('POST', `/approval-tasks/${taskId}/approve`, trimmed ? { remarks: trimmed } : {})
  },

  // Reject current stage (remarks required)
  rejectTask: async (taskId, remarks) => {
    if (!taskId) throw new Error('Task ID is required.')
    const trimmed = typeof remarks === 'string' ? remarks.trim() : ''
    if (!trimmed) throw new Error('Please enter a reason for rejection.')
    return req('POST', `/approval-tasks/${taskId}/reject`, { remarks: trimmed })
  },

  // ── Issuance, PDF & Hard-Copy OTP ────────────────────────────────
  // Student: list own issued documents (soft copies + hard-copy pickup records)
  getMyIssuedDocuments: async () => {
    const response = await req('GET', '/issuance/my')
    const data = response?.data ?? response
    return Array.isArray(data) ? data : (data?.issuedDocuments || [])
  },

  // Student: generate a 6-digit pickup OTP (valid for 30 minutes)
  generateCollectionOtp: async issuedDocumentId => {
    if (!issuedDocumentId) throw new Error('Issued Document ID is required.')
    return req('POST', `/issuance/${issuedDocumentId}/generate-otp`)
  },

  // Final-stage Staff / Admin: generate & issue soft-copy PDF
  issueSoftCopy: async applicationId => {
    if (!applicationId) throw new Error('Application ID is required.')
    return req('POST', `/issuance/applications/${applicationId}/soft-copy`)
  },

  // Final-stage Staff / Admin: mark hard-copy ready for pickup
  issueHardCopy: async applicationId => {
    if (!applicationId) throw new Error('Application ID is required.')
    return req('POST', `/issuance/applications/${applicationId}/hard-copy`)
  },

  // Final-stage Staff / Admin: verify student's 6-digit pickup OTP
  verifyCollectionOtp: async (issuedDocumentId, otp) => {
    if (!issuedDocumentId) throw new Error('Issued Document ID is required.')
    return req('POST', `/issuance/${issuedDocumentId}/verify-otp`, { otp })
  },

  getIssuedDocumentById: async issuedDocumentId => {
    if (!issuedDocumentId) throw new Error('Issued Document ID is required.')
    const response = await req('GET', `/issuance/${issuedDocumentId}`)
    const data = response?.data ?? response
    return data?.issuedDocument ?? data
  },

  // Public QR / Document ID verification lookup
  verifyIssuedDocument: async documentId => {
    if (!documentId?.trim()) throw new Error('Document Number or Verification ID is required.')
    return req('GET', `/issuance/issued/verify/${encodeURIComponent(documentId.trim())}`)
  },

  getIssuedDocumentDownloadUrl: issuedDocumentId =>
    `${BASE}/issuance/${issuedDocumentId}/download`,

  // ── legacy stubs (kept safe so older views do not crash) ─────────
  requests:    () => Promise.resolve([]),
  create:      () => Promise.resolve(null),
  advance:     () => Promise.resolve(null),
  reject:      () => Promise.resolve(null),
  collect:     () => Promise.resolve(null),

  students: async (params = {}) => {
    const result = await api.getStudentList(params)
    return result.students.map(student => ({
      prn: student.prn,
      name: student.name,
      branch: student.branch,
      approved: student.isActive ? 3 : 0,
    }))
  },
  approve:     () => Promise.resolve(null),
  staffList: async (params = {}) => {
    const result = await api.getStaffList(params)
    return result.staff.map(staff => ({
      employeeId: staff._id,
      name: staff.name,
      email: staff.email,
      role: staff.designation?.toLowerCase() || 'staff',
      department: staff.branch,
      phone: staff.phone,
      isActive: staff.isActive,
    }))
  },
  updatePhone: () => Promise.resolve(null),

  notifications:     () => Promise.resolve([]),
  readNotifications: () => Promise.resolve(null),
  verify:            () => Promise.resolve(null),

  // ── AI assistant ─────────────────────────────────────────────────
  ask: async ({ question, history = [] }) => {
    const assistantBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
    let response
    try {
      response = await fetch(`${assistantBase}/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history }),
      })
    } catch {
      throw new Error('Sorry, the assistant is unavailable right now. Please try again shortly.')
    }
    let result
    try { result = await response.json() } catch { result = {} }
    if (!response.ok) {
      const code = result?.error?.code
      if (code === 'RATE_LIMIT_EXCEEDED' || code === 'UPSTREAM_RATE_LIMITED')
        throw new Error('The assistant is busy. Please wait a moment and try again.')
      throw new Error('Sorry, the assistant is unavailable right now. Please try again shortly.')
    }
    if (typeof result?.answer !== 'string')
      throw new Error('Sorry, the assistant is unavailable right now. Please try again shortly.')
    return result.answer
  },
}

export default api

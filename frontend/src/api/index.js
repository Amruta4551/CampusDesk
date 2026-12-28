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
  const route = path.replace(/\/+$/, '') || '/'
  let url = `${BASE}${route}`
  if (method === 'GET' && body && typeof body === 'object') {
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
    headers: { 'Content-Type': 'application/json' },
  }
  if (body !== undefined && method !== 'GET') opts.body = JSON.stringify(body)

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
// The backend returns { data: { name, role, email, studentProfile, staffProfile, ... } }
// Profile sub-objects may contain name. We flatten to a consistent shape
// so the rest of the frontend can always read user.name and user.role directly.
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

  // 5.5 — restore session on page load / refresh
  session: () => req('GET', '/auth/me').then(userFromAuthResponse).catch(() => null),

  // 5.4 — sign in (students, staff, admin)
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

  // 5.1 — student self-registration
  // Backend: POST /api/auth/signup/student
  // Fields: email, password, name, phone, departmentId, prn,
  //         currentYear (number), admissionYear (number), passoutYear (number)
  // Note: 'role' must NOT be sent; backend assigns "student".
  // Note: student account starts inactive; admin must activate it.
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

  // 5.6 — sign out
  logout: () => req('GET', '/auth/signout'),

  // 5.7 — request a password-reset email
  // Backend: POST /api/auth/request-reset-password-link  body: { email }
  // Always returns 200 regardless of whether the email exists.
  requestPasswordReset: ({ email }) =>
    req('POST', '/auth/request-reset-password-link', { email: email.trim().toLowerCase() }),

  // 5.8 — submit the new password from the reset-link page
  // Backend: POST /api/auth/reset-password  body: { token, password, confirmPassword }
  // token comes from ?token= in the URL (extracted by the ResetPassword page)
  resetPassword: ({ token, password, confirmPassword }) =>
    req('POST', '/auth/reset-password', { token, password, confirmPassword }),

  // 5.3 — staff sets their initial password from invitation link
  // Backend: POST /api/auth/staff/create-password  body: { token, password, confirmPassword }
  // token comes from ?token= in the URL (extracted by the CreatePassword page)
  createPassword: ({ token, password, confirmPassword }) =>
    req('POST', '/auth/staff/create-password', { token, password, confirmPassword }),


// **** Department Functions ****
  // 4 — fetch departments + designations for the Add Staff form
  // Backend: GET /api/department
  // Returns: { departments: [...], designations: [...] }
  // The frontend must NOT hardcode designations; use this response.

  // Fetch all departments and designations
  getDepartments: async () => {
    const response = await req('GET', '/department/')
    const data = response?.data ?? response

    if (!Array.isArray(data?.departments) || !Array.isArray(data?.designations)) {
      throw new Error('The department service returned an unexpected response.')
    }

    return { departments: data.departments, designations: data.designations }
  },

  // Fetch a single department by id
  getDepartment: async id => {
    const response = await req('GET', `/department/${id}`)
    const data = response?.data ?? response
    return data?.department ?? data
  },

  // Create a department
  createDepartment: async ({ name, code }) => {
    const response = await req('POST', '/department/', {
      name: name.trim(),
      code: code.trim().toUpperCase(),
    })
    const data = response?.data ?? response
    return data?.department ?? data
  },

  // Update a department
  updateDepartment: async (id, fields) => {
    const payload = { ...fields }
    if (typeof payload.name === 'string') payload.name = payload.name.trim()
    if (typeof payload.code === 'string') payload.code = payload.code.trim().toUpperCase()

    const response = await req('PUT', `/department/${id}`, payload)
    const data = response?.data ?? response
    return data?.department ?? data
  },

  // 5.2 — admin creates a staff account (sends invitation email)
  // Backend: POST /api/auth/signup/staff
  // Fields: email, name, phone, designation, departmentId
  // Note: 'role' must NOT be sent; backend assigns "staff".
  // Note: backend emails a password-setup link; no password in this request.

  // add a new staff member (admin only)
  addStaff: d => req('POST', '/auth/signup/staff', {
    email:        d.email.trim().toLowerCase(),
    name:         d.name.trim(),
    phone:        d.phone,
    designation:  d.designation,
    departmentId: d.departmentId,
  }),

  // get staff profile (for the logged-in staff member)
  getStaffProfile: async () => {
    const response = await req('GET', '/staff/me')
    const profile = response?.staff ?? response
    return profile ? userFromProfile(profile) : null
  },

  // get staff list (for admin / HOD)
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

  // get a single staff member by ID (for admin)
  getStaff: async id => {
    if (!id) throw new Error('Staff ID is required.')

    const response = await req('GET', `/staff/${id}`)
    const profile = response?.staff ?? response
    return profile ? userFromProfile(profile) : null
  },

  //get a single staff member by email (for admin)
  updateStaff: async (id, fields) => {
    if (!id) throw new Error('Staff ID is required.')

    const response = await req('PUT', `/staff/${id}`, fields)
    const profile = response?.staff ?? response
    return profile ? userFromProfile(profile) : null
  },

  // set a staff member's active/inactive status (for admin)
  setStaffStatus: async (id, isActive) => {
    if (!id) throw new Error('Staff ID is required.')
    if (typeof isActive !== 'boolean') {
      throw new Error('Staff status must be true or false.')
    }

    return req('PATCH', `/staff/${id}/status`, { isActive })
  },

  // get student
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

  // ── document-request operations ──────────────────────────────────
  // NOTE: These routes are NOT yet implemented in the backend.
  // They return empty stubs so the frontend loads without errors.
  // Replace each stub with a real req() call once the backend implements it.

  requests:    () => Promise.resolve([]),
  create:      ()  => Promise.resolve(null),
  advance:     ()  => Promise.resolve(null),
  reject:      ()  => Promise.resolve(null),
  collect:     ()  => Promise.resolve(null),

  // ── user-management operations ───────────────────────────────────
  students: async (params = {}) => {
    const result = await api.getStudentList(params)
    return result.students.map(student => ({
      prn: student.prn,
      name: student.name,
      branch: student.branch,
      approved: student.isActive ? 3 : 0,
    }))
  },
  approve:     ()  => Promise.resolve(null),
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
  updatePhone: ()  => Promise.resolve(null),

  // ── notifications ────────────────────────────────────────────────
  // NOTE: Not yet implemented in the backend — returning empty stubs.

  notifications:     () => Promise.resolve([]),
  readNotifications: () => Promise.resolve(null),

  // ── public document verification ─────────────────────────────────
  // NOTE: Not yet implemented in the backend — returning null stub.

  verify: () => Promise.resolve(null),

  // ── AI assistant ─────────────────────────────────────────────────
  // Uses VITE_API_URL (the separate assistant server), not VITE_API_BASE_URL.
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

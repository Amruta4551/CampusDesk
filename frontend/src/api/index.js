// DATA-ACCESS LAYER — wired to the real backend.
// Base URL: VITE_API_BASE_URL (set in .env, e.g. https://campusdesk-seven.vercel.app/api)
// All functions are async and throw new Error(human message) on failure.
// Field shapes match the README_backend.md spec exactly.

const BASE = '/api'

// ── constants the UI reads directly (unchanged from mock) ───────────
export const TYPES  = { Bonafide: 2, Transcript: 7, 'ID Card Reissue': 5, 'Fee Receipt Copy': 1, 'No-Dues': 3 }
export const STAGES = ['Requested', 'Processing', 'Ready for Pickup', 'Collected']
export const ROLES  = ['staff', 'hod', 'principal']

// ── shared fetch helper ─────────────────────────────────────────────
async function req(method, path, body) {
  const opts = {
    method,
    credentials: 'include',           // send / receive HTTP-only auth cookie
    headers: { 'Content-Type': 'application/json' },
  }
  if (body !== undefined) opts.body = JSON.stringify(body)

  let res
  try {
    res = await fetch(`${BASE}${path}`, opts)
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
  return {
    ...raw,
    name:  raw.name  || profile.name  || raw.email || 'User',
    role:  raw.role  || 'student',
    email: raw.email || '',
    prn:   raw.prn   || profile.prn   || '',
    phone: raw.phone || profile.phone || '',
    branch: raw.branch || profile.department?.name || profile.departmentId || '',
    year:   raw.year   || (profile.currentYear ? String(profile.currentYear) : ''),
    div:    raw.div    || '',
    approved: raw.approved ?? (profile.isActive ? 3 : 0),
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
  session: () => req('GET', '/auth/me').then(normaliseUser).catch(() => null),

  // 5.4 — sign in (students, staff, admin)
  login: ({ email, password }) =>
    req('POST', '/auth/signin', { email: email.trim().toLowerCase(), password }).then(normaliseUser),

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

  // 4 — fetch departments + designations for the Add Staff form
  // Backend: GET /api/department
  // Returns: { departments: [...], designations: [...] }
  // The frontend must NOT hardcode designations; use this response.
  getDepartments: async () => {
    const response = await req('GET', '/department')
    const data = response?.data ?? response
    if (!Array.isArray(data?.departments) || !Array.isArray(data?.designations)) {
      throw new Error('The department service returned an unexpected response.')
    }
    return { departments: data.departments, designations: data.designations }
  },

  // 5.2 — admin creates a staff account (sends invitation email)
  // Backend: POST /api/auth/signup/staff
  // Fields: email, name, phone, designation, departmentId
  // Note: 'role' must NOT be sent; backend assigns "staff".
  // Note: backend emails a password-setup link; no password in this request.
  addStaff: d => req('POST', '/auth/signup/staff', {
    email:        d.email.trim().toLowerCase(),
    name:         d.name,
    phone:        d.phone,
    designation:  d.designation,
    departmentId: d.departmentId,
  }),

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
  // NOTE: Not yet implemented in the backend — returning empty stubs.

  students:    ()  => Promise.resolve([]),
  approve:     ()  => Promise.resolve(null),
  staffList:   ()  => Promise.resolve([]),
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

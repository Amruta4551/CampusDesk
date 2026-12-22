CAMPUSDESK — BACKEND DEVELOPER REFERENCE
=========================================

Last updated: December 2026
Audience: Backend developer who is replacing the frontend mock layer with real server endpoints.

This document lists every place in the frontend that requires a real backend API call,
what data it sends, what it expects in return, which component triggers it, and what
security or infrastructure requirements apply. Read the entire document before you
write a single line of server code.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 1 — HOW THE FRONTEND CALLS THE BACKEND
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

File:  frontend/src/api/index.js
Role:  Single data-access layer. Every component in the frontend calls api.someFunction().
       No component makes a fetch() call directly. This is the ONLY file you replace.

How it works today (mock):
  - All functions run against an in-browser localStorage database.
  - A shared password "demo1234" is hardcoded (dev only).
  - There is no real session, no real email, no real OTP randomness.

How it must work after your changes:
  - Each function becomes a fetch() call to a real endpoint.
  - Keep the exact same function names and return shapes — the UI code does not change.
  - Every function is async and must throw new Error(message) on failure (not reject
    with an object). The UI reads err.message directly for display to the user.
  - On empty list responses return [] not null.
  - On void/no-content responses return null.

Environment variable used by the frontend:
  VITE_API_URL   — base URL of the backend server, e.g. http://localhost:3001
  Set in:  frontend/.env  (copy from frontend/.env.example)
  Used by: api.ask() only (the AI assistant).  All other endpoints are relative,
           so the Vite dev server proxy or the deployment configuration must route
           /api/* (or whatever prefix you choose) to the backend.

Authentication transport:
  Use HTTP-only cookies (session cookie or JWT cookie).
  The frontend must call fetch() with { credentials: 'include' } for all
  authenticated endpoints so the cookie is sent cross-origin.
  The current mock uses localStorage — that must be replaced with a cookie.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 2 — ENDPOINT CATALOGUE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Each entry follows this format:

  FUNCTION NAME
  ─────────────
  File / component that calls it
  Triggered by
  Suggested endpoint + method
  Request body / query params
  Expected response shape
  Who may call it (roles)
  Security notes
  Current mock behaviour (what the demo does right now)


────────────────────────────────────────────────────────────────────────────────────
2.1  api.session()
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/components/ui.jsx — Protected()
                   frontend/src/pages/Console.jsx — useAsync on mount
Triggered by:      Every page load that renders a Protected route, and Console mount.
Endpoint:          GET /me
Request:           None (reads session cookie).
Response (200):    User object (see Section 3 for shape) or null if not logged in.
Who may call:      Public (unauthenticated also returns null, not an error).
Security:          Return null — not 401 — when no session exists; the frontend
                   uses null to redirect to /login.
Mock behaviour:    Reads db.session (email string) and finds matching user in localStorage.


────────────────────────────────────────────────────────────────────────────────────
2.2  api.login({ email, password })
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Auth.jsx — LoginForm
Triggered by:      User submits the "Log in" form.
Endpoint:          POST /auth/login
Request body:      { "email": "...", "password": "..." }
Response (200):    User object (see Section 3).
Who may call:      Public.
Security:
  - Hash passwords with bcrypt (cost ≥ 12) or Argon2.
  - Set an HTTP-only, Secure, SameSite=Strict session cookie on success.
  - On failure always return the same generic error: "Email or password is incorrect."
    Never reveal whether the email exists.
  - Rate-limit: max 10 login attempts per IP per 15 minutes; return 429 after.
  - Log failed attempts; consider account lockout after 5 consecutive failures.
Mock behaviour:    Checks password === "demo1234" and sets db.session to email.


────────────────────────────────────────────────────────────────────────────────────
2.3  api.signup({ name, email, password, prn, branch, year, div, phone })
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Auth.jsx — SignupForm
Triggered by:      User submits the "Create account" form.
Endpoint:          POST /auth/signup
Request body:      {
                     "name": "Full Name",
                     "email": "student@college.edu",
                     "password": "...",
                     "prn": "72210345K",
                     "branch": "Computer Engineering",
                     "year": "TE",
                     "div": "B",
                     "phone": "+91 90000 00000"
                   }
Response (200):    User object with role "student" and approved = 0.
Who may call:      Public.
Security:
  - Reject duplicate email or PRN with a clear message.
  - Validate PRN format: 8 digits followed by one capital letter, e.g. 72210345K.
  - Validate phone: 10–16 digits / spaces / +.
  - New student starts with approved = 0 (needs Staff → HOD → Principal sign-off).
  - Set session cookie on success (auto-login after signup).
  - Do NOT allow role or approved to be set by the client body.
Mock behaviour:    Creates user in localStorage with approved:0, sets session.


────────────────────────────────────────────────────────────────────────────────────
2.4  api.logout()
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — header profile menu, both
                   student and office variants
Triggered by:      User clicks "Log out".
Endpoint:          POST /auth/logout
Request:           None.
Response (200):    null
Who may call:      Any authenticated user.
Security:          Invalidate the server-side session and clear the cookie.
Mock behaviour:    Sets db.session = null.


────────────────────────────────────────────────────────────────────────────────────
2.5  api.requestPasswordReset({ email })
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Auth.jsx — ForgotModal
                   frontend/src/api/index.js — requestPasswordReset function
Triggered by:      User submits the "Forgot password?" form.
Endpoint:          POST /auth/forgot-password
Request body:      { "email": "student@college.edu" }
Response (200):    null  (always; see security note below)
Who may call:      Public.
Security:
  - CRITICAL: Always return HTTP 200 with the same body regardless of whether
    the email is registered. Never reveal which addresses exist.
  - If the email exists, generate a cryptographically random single-use token,
    store it hashed with an expiry of 1 hour, and email the user a reset link:
      https://your-domain/reset-password?token=<raw_token>
  - Rate-limit: max 3 requests per IP per hour; return 429 silently (still 200
    to the client, just do not send an email).
  - The reset-password page (which the email links to) is NOT part of this frontend
    codebase yet. The backend developer must build or confirm that page.
  - Tokens must be single-use (invalidate on first use) and time-limited.
Mock behaviour:    Waits 600 ms then resolves with null. No email is sent.
                   The success message shown is labelled "DEMO BEHAVIOUR" in the code.


────────────────────────────────────────────────────────────────────────────────────
2.6  api.requests()
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — useAsync on mount
Triggered by:      Dashboard/office page load, and after every mutating action
                   (create, advance, reject, collect).
Endpoint:          GET /requests
Request:           None (uses session cookie to identify caller).
Response (200):    Array of Request objects (see Section 3).
Who may call:      Any authenticated user.
Security:
  - Students receive only their own requests, and their OTP is included.
  - Staff / HOD / Principal / Admin receive all requests but MUST NOT receive
    the student's OTP field.
  - Never return another student's OTP to anyone but the owner.
Mock behaviour:    Filters by prn for students, includes otp for students only.


────────────────────────────────────────────────────────────────────────────────────
2.7  api.create({ type, purpose })
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — Apply modal and Apply-again modal
Triggered by:      Student submits the "Apply for a document" form, or clicks
                   "Apply again" on a rejected card and submits the pre-filled form.
Endpoint:          POST /requests
Request body:      { "type": "Bonafide", "purpose": "Scholarship application" }
                   Valid types: Bonafide, Transcript, ID Card Reissue,
                                Fee Receipt Copy, No-Dues
Response (200):    null  (list is refreshed via api.requests() after)
Who may call:      Students only.
Security:
  - Enforce the type whitelist server-side.
  - Create a unique reference number in the format CD-YYYY-NNNN.
  - Create a unique verification code (CDV-NNNN-XXXX) using a CSPRNG —
    never derive it predictably from the reference number as the mock does.
  - Set stage = 0 (Requested).
  - Submitting after a rejection creates a NEW request; the rejected one remains.
Mock behaviour:    Increments a counter, uses n*97 as hex code (predictable — unsafe).


────────────────────────────────────────────────────────────────────────────────────
2.8  api.advance(ref)
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/components/RequestCard.jsx — "Start processing" /
                   "Mark ready for pickup" buttons
                   frontend/src/pages/Console.jsx — act() dispatcher
Triggered by:      Staff or admin clicks an action button on a request card.
Endpoint:          POST /requests/:ref/advance
Request body:      (none — ref is in the URL path)
Response (200):    null
Who may call:      Staff and Admin only.
Security:
  - Reject if stage < 0 or stage > 1.
  - When advancing to stage 2 (Ready for Pickup), generate a 6-digit OTP using a
    CSPRNG. Store it hashed server-side; return the plain value only to the owner
    student via api.requests().
  - Send a notification to the student (see api.notifications()).
Mock behaviour:    Uses crypto.getRandomValues for OTP (acceptable approach, keep it).


────────────────────────────────────────────────────────────────────────────────────
2.9  api.reject({ ref, reason })
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/components/RequestCard.jsx — "Reject" button
                   frontend/src/pages/Console.jsx — Reject modal
Triggered by:      Staff or admin submits the rejection reason form.
Endpoint:          POST /requests/:ref/reject
Request body:      { "reason": "Police report copy missing" }
Response (200):    null
Who may call:      Staff and Admin only.
Security:
  - Reject if stage < 0 or stage > 2.
  - Set stage = -1, store reason, clear otp.
  - Notify the student.
Mock behaviour:    Sets stage:-1, reason, otp:null in localStorage.


────────────────────────────────────────────────────────────────────────────────────
2.10  api.collect({ ref, otp })
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — Collect modal / OtpBoxes component
Triggered by:      Staff enters the student's 6-digit OTP at the counter and submits.
Endpoint:          POST /requests/:ref/collect
Request body:      { "otp": "482913" }
Response (200):    null
Who may call:      Staff and Admin only.
Security:
  - Verify the submitted OTP against the stored hash.
  - Reject if stage !== 2 or OTP does not match.
  - On success: set stage = 3, clear stored OTP hash.
  - Notify the student.
  - Rate-limit OTP attempts: max 5 per request reference per hour.
Mock behaviour:    Plain-text OTP comparison (unsafe — replace with hash comparison).


────────────────────────────────────────────────────────────────────────────────────
2.11  api.students()
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — office sidebar "Profile approvals"
Triggered by:      Office dashboard page load.
Endpoint:          GET /students
Request:           None.
Response (200):    Array of User objects (role = "student"), all fields.
Who may call:      Staff, HOD, Principal, Admin.
Security:          Students must not call this endpoint.
Mock behaviour:    Returns all users with role "student" from localStorage.


────────────────────────────────────────────────────────────────────────────────────
2.12  api.approve(prn)
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — "Approve as …" button in sidebar
Triggered by:      Staff / HOD / Principal clicks approve for a student.
Endpoint:          POST /students/:prn/approve
Request body:      (none — prn is in the URL path)
Response (200):    null
Who may call:      Staff (approved step 0), HOD (step 1), Principal (step 2), Admin (any).
Security:
  - Enforce the sequential approval order server-side. A HOD cannot approve a
    student who has not yet been approved by Staff.
  - Admin may approve at any step.
  - Notify the student at each approval.
Mock behaviour:    Checks ROLES[s.approved] === u.role or u.role === "admin".


────────────────────────────────────────────────────────────────────────────────────
2.13  api.addStaff({ name, employeeId, email, role, department, phone, dateOfJoining })
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — "Add staff member" modal
                   (admin only, button visible only when me.role === "admin")
Triggered by:      Admin submits the "Add staff member" form.
Endpoint:          POST /staff
Request body:      {
                     "name": "Full Name",
                     "employeeId": "EMP001",
                     "email": "staff@college.edu",
                     "role": "staff",          // "staff" | "hod" | "principal"
                     "department": "CS",
                     "phone": "9876543210",    // exactly 10 digits
                     "dateOfJoining": "2024-07-15"  // optional, YYYY-MM-DD, not future
                   }
Response (200):    Staff member object (see Section 3).
Who may call:      Admin only.
Security:
  - Enforce Admin role server-side (never trust the UI).
  - Validate uniqueness of employeeId and email.
  - employeeId: letters and numbers only.
  - email: valid format, college domain if required.
  - phone: exactly 10 digits.
  - dateOfJoining: valid date, not in the future.
  - department: required for staff and hod, optional for principal.
  - DO NOT accept a password in this request. Instead, after creating the account,
    send the new staff member an email with a secure one-time link to set their own
    password. The link must be time-limited (e.g. 24 hours) and single-use.
Mock behaviour:    Validates in JS, pushes to localStorage. No email is sent.


────────────────────────────────────────────────────────────────────────────────────
2.14  api.staffList()
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — office sidebar "Staff members"
                   section (visible only when me.role === "admin")
Triggered by:      Admin's office dashboard page load.
Endpoint:          GET /staff
Request:           None.
Response (200):    Array of Staff member objects (name, employeeId, role, department).
Who may call:      Admin only.
Security:          Enforce Admin role server-side. Do not expose email or phone here.
Mock behaviour:    Filters users by role in ['staff','hod','principal'] && has employeeId.


────────────────────────────────────────────────────────────────────────────────────
2.15  api.updatePhone({ phone })
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — "Edit profile" modal
Triggered by:      Student submits the phone edit form.
Endpoint:          PATCH /me
Request body:      { "phone": "+91 90000 00001" }
Response (200):    null
Who may call:      Students only (also validates on server that caller is a student).
Security:
  - Validate phone format: 10–16 characters, digits / spaces / plus.
  - Only update the phone field; do not allow any other profile field to be changed
    via this endpoint.
Mock behaviour:    Sets phone on the user in localStorage.


────────────────────────────────────────────────────────────────────────────────────
2.16  api.notifications()
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — bell icon in student header,
                   useAsync on mount
Triggered by:      Student dashboard page load; also re-fetched when bell is clicked.
Endpoint:          GET /notifications
Request:           None.
Response (200):    Array of { text: string, read: boolean }
Who may call:      Students only (each student sees only their own notifications).
Security:          Filter by prn / userId server-side.
Mock behaviour:    Filters db.notes by prn === me.prn.


────────────────────────────────────────────────────────────────────────────────────
2.17  api.readNotifications()
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Console.jsx — triggered when bell is clicked
                   (before opening the notifications modal)
Triggered by:      Student opens the notifications panel.
Endpoint:          POST /notifications/read
Request:           None.
Response (200):    null
Who may call:      Students only.
Security:          Mark only the calling student's notifications as read.
Mock behaviour:    Sets read:true on all notes with prn === me.prn.


────────────────────────────────────────────────────────────────────────────────────
2.18  api.verify(code)
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/pages/Documents.jsx — Verify page and Landing.jsx
                   verify section
Triggered by:      Visitor submits a verification code on the public /verify page.
Endpoint:          GET /verify/:code
Request:           Code is a URL path parameter (also sent as ?code= from the
                   Landing page form; normalise on the server).
Response (200):    If valid:
                     {
                       "Document": "Bonafide",
                       "Reference": "CD-2026-0142",
                       "Issued to": "Aarav Deshmukh",
                       "PRN": "72210345K",
                       "Branch": "Computer Engineering",
                       "Status": "Ready for Pickup"
                     }
                   If not found or stage < 2: null  (not an error — the UI shows
                   a "not found" card when null is returned)
Who may call:      Public (no authentication required).
Security:
  - Return only the fields listed above — never expose internal IDs, OTPs, or
    student contact details.
  - Only return a result if stage >= 2 (document prepared or collected).
  - Do not expose which codes exist or don't exist through timing differences.
Mock behaviour:    Finds request by code, returns subset of fields if stage >= 2.


────────────────────────────────────────────────────────────────────────────────────
2.19  api.ask({ question, history })  — AI ASSISTANT
────────────────────────────────────────────────────────────────────────────────────
File / component:  frontend/src/components/Assistant.jsx
Triggered by:      User sends a message in the chat widget (bottom-right FAB).
Endpoint:          POST /assistant
                   Full URL: ${VITE_API_URL}/assistant
                   (VITE_API_URL is set in frontend/.env, defaults to
                    http://localhost:3001)
Request body:      {
                     "question": "How do I collect my document?",  // ≤ 500 chars
                     "history": [                                   // optional, last 6
                       { "role": "user",      "content": "..." },
                       { "role": "assistant", "content": "..." }
                     ]
                   }
Response (200):    { "answer": "Go to the Student Section ..." }
Error format:      { "error": { "code": "RATE_LIMIT_EXCEEDED", "message": "..." } }
Who may call:      Public (no authentication required by the frontend, but you may
                   add auth if desired).
Security:
  - API key (GEMINI_API_KEY) must NEVER be in the frontend. It lives in
    backend/.env only.
  - Rate-limit: 10 requests per IP per minute; return 429.
  - CORS: restrict Access-Control-Allow-Origin to the exact frontend origin
    (ALLOWED_ORIGIN env var).
  - System prompt includes backend/knowledge/campusdesk.md so the assistant
    only answers CampusDesk questions.
  - Never ask for or reveal OTPs, passwords, or credentials in any answer.
  - Use store: false (stateless calls to Gemini).

Backend server already written:
  backend/server.js  — a Node.js HTTP server using the Gemini Interactions API.
  It is complete and functional. Start it with:
    cd backend && npm start
  Required env vars in backend/.env:
    GEMINI_API_KEY=...
    ALLOWED_ORIGIN=http://localhost:5173
    PORT=3001  (optional, defaults to 3001)
  Run tests with:  cd backend && npm test

  The frontend calls this server at VITE_API_URL/assistant. In production, set
  VITE_API_URL to the deployed backend URL and configure ALLOWED_ORIGIN to the
  production frontend domain.

Error codes the frontend handles:
  RATE_LIMIT_EXCEEDED      → "The assistant is busy. Please wait a moment."
  UPSTREAM_RATE_LIMITED    → same message
  Any other error / 5xx    → "Sorry, the assistant is unavailable right now."
Mock behaviour:    N/A — this endpoint already has a real server implementation.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 3 — DATA SHAPES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

User object (returned by session, login, signup):
  {
    "name":     "Aarav Deshmukh",
    "email":    "aarav@campusdesk.edu",
    "role":     "student",          // "student" | "staff" | "hod" | "principal" | "admin"
    "prn":      "72210345K",        // students only
    "branch":   "Computer Engineering",  // students only
    "year":     "TE",               // students only
    "div":      "B",                // students only
    "phone":    "+91 90000 00000",  // students only
    "approved": 2                   // students only: 0 = pending, 1 = staff, 2 = hod, 3 = principal
  }

Staff member object (returned by addStaff, staffList):
  {
    "name":          "Staff Name",
    "employeeId":    "EMP001",
    "email":         "staff@campusdesk.edu",
    "role":          "staff",   // "staff" | "hod" | "principal"
    "department":    "Computer Engineering",
    "phone":         "9876543210",
    "dateOfJoining": "2024-07-15"  // null if not set
  }

Request object (returned inside requests() array):
  {
    "ref":     "CD-2026-0146",
    "code":    "CDV-0146-A3B2",    // verification code (shown on certificate QR)
    "type":    "No-Dues",          // one of the five document types
    "stage":   1,                  // -1 = Rejected, 0–3 = Requested/Processing/Ready/Collected
    "prn":     "72210345K",
    "name":    "Aarav Deshmukh",   // resolved from student record
    "branch":  "Computer Engineering",
    "purpose": "Semester clearance",
    "date":    "02 Nov 2026",      // human-readable creation date
    "reason":  null,               // rejection reason, or null
    "otp":     null                // 6-digit string, or null; ONLY included for the
                                   // owning student, never for office roles
  }

Stage integer mapping (also in api.STAGES on the frontend):
  -1 = Rejected
   0 = Requested
   1 = Processing
   2 = Ready for Pickup
   3 = Collected

Document types and default turnaround days (api.TYPES):
  Bonafide:        2 working days
  Transcript:      7 working days
  ID Card Reissue: 5 working days
  Fee Receipt Copy:1 working day
  No-Dues:         3 working days

Approval chain order (api.ROLES):
  Index 0 = staff
  Index 1 = hod
  Index 2 = principal
  student.approved tracks how many levels have been approved (0 = none, 3 = all).


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 4 — ROUTES AND PAGES THAT NEED BACKEND DATA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/                          Landing page
  - Public. No auth required.
  - Contains a "verify" form at the bottom → calls api.verify(code).

/login                     Auth page (login + signup tabs + forgot password modal)
  - Calls api.login(), api.signup(), api.requestPasswordReset().
  - On success, redirects to /dashboard (student) or /office (others).

/dashboard                 Student dashboard
  Protected: role must be "student".
  On mount calls: api.session(), api.requests(), api.notifications().
  Actions call: api.create(), api.advance(), api.reject() [not applicable for
                students], api.collect() [n/a], api.readNotifications(),
                api.updatePhone(), api.approve() [n/a].

/office                    Office / admin console
  Protected: role must be "staff" | "hod" | "principal" | "admin".
  On mount calls: api.session(), api.requests(), api.students(),
                  api.staffList() [admin only].
  Actions call: api.advance(), api.reject(), api.collect(), api.approve(),
                api.addStaff() [admin only].

/certificate/:id           Certificate preview page
  Protected: any authenticated user.
  Currently displays a sample template only. No backend call yet.
  FUTURE: will need an endpoint to fetch certificate data by request reference
  (GET /requests/:ref/certificate) returning the data object for the HTML template.

/verify                    Public document verification page
  Calls api.verify(code).


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 5 — MODALS AND WHAT THEY NEED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Apply for a document (student)
  File: Console.jsx — modal.type === "apply"
  Calls: api.create({ type, purpose })
  On success: modal closes, request list reloads.

Apply again on a rejected card (student)
  File: Console.jsx — modal.type === "apply" with prefillPurpose
        RequestCard.jsx — "Apply again" button (shown only for student + stage === -1)
  Behaviour: same as Apply, purpose field pre-filled with the rejected request's purpose.
  Calls: api.create({ type, purpose }) — creates a NEW request; rejected one stays.

Reject request (staff/admin)
  File: Console.jsx — modal.type === "reject"
  Calls: api.reject({ ref, reason })

Verify OTP at counter (staff/admin)
  File: Console.jsx — modal.type === "collect"
        OtpBoxes.jsx — 6-box OTP input component
  Calls: api.collect({ ref, otp })

Add staff member (admin only)
  File: Console.jsx — modal.type === "addStaff"
  Calls: api.addStaff(d)
  Special: backend must send password-setup email to new staff; no password in request.

Edit phone (student)
  File: Console.jsx — modal.type === "phone"
  Calls: api.updatePhone({ phone })

View details (any user)
  File: Console.jsx — modal.type === "details"
  No API call; displays data already loaded from api.requests().

Notifications (student)
  File: Console.jsx — modal.type === "notes"
  api.readNotifications() is called BEFORE the modal opens (on bell click).
  Modal displays notes already loaded from api.notifications().

Forgot password (login page)
  File: Auth.jsx — ForgotModal component
  Calls: api.requestPasswordReset({ email })
  Always shows the same success message regardless of server response.

Certificate viewer / PDF download (staff/admin, any user on /certificate)
  File: CertificateViewer.jsx
  Currently uses a static HTML template with sample data.
  No backend call currently. When real certificate data is wired up, the backend
  must supply:  title, documentId, issueDate, verificationCode, verifyPage,
                qrDataUrl (base64 PNG from the QR code library), student object,
                body text, details rows, closingText, place, approvals array.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 6 — WHAT THE UI DOES WITH ERRORS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The frontend always reads the error as:   err.message
Your backend must respond with JSON like:  { "error": "Human readable message." }
Your api.js wrapper must throw:            throw new Error(json.error) or throw new Error(json.error.message)

UI state per screen:
  Login / signup forms     → error message shown inline below the form fields
  Dashboard on page load   → "Loading…" then "Try again" button on error
  Modals                   → error message shown inside the modal, button re-enabled
  Assistant widget         → error message shown as a chat bubble
  Certificate / Verify     → error card shown in place of content

Do NOT use HTTP status codes to communicate domain errors to the UI.
Always return 200 with an error field, or use a consistent error shape:
  { "error": { "code": "MACHINE_CODE", "message": "Human message." } }
Then in api.js:   throw new Error(json.error.message)

The assistant (Section 2.19) uses error codes — that logic is already in api.js and
the server. Do not change those codes.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 7 — SECURITY CHECKLIST (must-do before production)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Authentication & Sessions
  [ ] Passwords hashed with bcrypt (cost ≥ 12) or Argon2.
  [ ] Sessions use HTTP-only, Secure, SameSite cookies.
  [ ] Session tokens have a sensible expiry (e.g. 8 hours for staff, 30 days for
      students with a "remember me" option).
  [ ] api.session() returns null on no session, never throws.

Authorisation
  [ ] Every endpoint checks the caller's role server-side. Never trust the UI.
  [ ] Students cannot access /staff, /students, advance, reject, or collect.
  [ ] Office roles cannot access student-only routes (updatePhone, notifications).
  [ ] Admin-only endpoints (addStaff, staffList) are enforced on the server.

Verification codes
  [ ] Generated with CSPRNG, not derivable from the reference number.
  [ ] Stored in the database, not in the reference number itself.

OTPs
  [ ] Generated with CSPRNG (6 digits).
  [ ] Stored hashed (not plain text).
  [ ] Rate-limited: 5 wrong attempts per ref → lock and notify staff.
  [ ] Expire if not used within a reasonable window (e.g. 48 hours).

Forgot password
  [ ] Reset tokens: CSPRNG, stored hashed, 1-hour expiry, single-use.
  [ ] Never reveal whether an email is registered (always 200).
  [ ] Rate-limit per IP.

Staff creation
  [ ] No password in POST /staff body.
  [ ] One-time setup link emailed on creation.

API security
  [ ] CORS restricted to known frontend origins.
  [ ] Rate limiting on all public endpoints.
  [ ] Request body size limits (the assistant server already has 16 KB).
  [ ] Input validation and sanitisation on all endpoints.
  [ ] SQL/NoSQL injection prevention (parameterised queries or ORMs).

Certificates / QR codes
  [ ] The verification QR code links to a public URL that calls GET /verify/:code.
  [ ] Never put student PII in the QR code directly.

Gemini API key
  [ ] In backend/.env only. Never in the frontend bundle.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 8 — ENVIRONMENT VARIABLES SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Frontend (frontend/.env — set before running "npm run dev" or build):
  VITE_API_URL       URL of the backend assistant server
                     Default: http://localhost:3001
                     Used in: frontend/src/api/index.js → api.ask()

Backend (backend/.env — required before running "npm start"):
  GEMINI_API_KEY     Google Gemini API key (get from https://ai.google.dev/)
  ALLOWED_ORIGIN     Exact frontend origin for CORS, e.g. http://localhost:5173
  PORT               HTTP port for the assistant server (default 3001)

You will need additional env vars for your database, session secret, email
service credentials, etc. These are not part of the frontend codebase.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 9 — HOW TO WIRE UP api/index.js (step-by-step)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Keep the const api = (() => { ... })() wrapper and the TYPES / STAGES / ROLES
   constants — the UI uses them directly for labels and logic.

2. Replace each function body. Template for a simple authenticated POST:

     create: async ({ type, purpose }) => {
       const res = await fetch('/api/requests', {
         method: 'POST',
         credentials: 'include',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ type, purpose }),
       })
       const json = await res.json()
       if (!res.ok) throw new Error(json.error?.message || 'Something went wrong.')
       return json.data ?? null
     },

3. For api.ask(), use the full VITE_API_URL base URL:

     ask: async ({ question, history = [] }) => {
       const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
       const res = await fetch(`${baseUrl}/assistant`, { ... })
       ...
     }
     The ask() function is already correctly implemented — do not change it.

4. Remove all mock seed data, the localStorage helpers (db, save, seed, etc.),
   and the wrap() helper.

5. Keep the const wrap = ... and existing wrapping if you want the 150 ms delay
   to stay during development; remove it in production.

6. Run the existing tests after each change:
     cd frontend && npm run build   (must pass with exit code 0)


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 10 — FEATURES NOT YET IN THE FRONTEND (future work)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

These are gaps in the current frontend that the backend developer should be aware of:

1. Password reset page (/reset-password?token=...)
   The forgot-password flow emails a link, but that page does not exist in this
   frontend yet. The backend must either serve it, or the frontend developer must
   build it. The endpoint needed:
     POST /auth/reset-password   body: { token, newPassword }

2. Certificate data endpoint
   The certificate viewer (/certificate/:id and inline on request cards) currently
   renders a static sample template. When real data is needed:
     GET /requests/:ref/certificate
   Returns the data object described in Section 5 (Certificate viewer).
   The frontend's CertificateViewer.jsx accepts a "data" prop — pass the API
   response as that prop.

3. QR code generation
   The verification QR code on the certificate must be a base64 PNG linking to
   your-domain/verify?code=XXXX. The backend should generate this and return it
   in the qrDataUrl field. The frontend renders it in an <img> tag.

4. Email notifications
   All notification content (request accepted, ready for pickup, etc.) is currently
   stored in-browser. The backend must implement real email delivery using the
   texts already defined in the mock (api.notify() calls).

5. Admin password management
   There is no "change my own password" feature in the frontend currently.
   Consider adding it to the Edit profile modal once the backend supports it.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
END OF DOCUMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Integration contract
Replace each function in `frontend/src/api/index.js` with a request. Keep names and return shapes.
Loading: the UI shows "Loading…" and disables submit buttons. Errors: throw `Error(message)`. Empty: return `[]`. Success: return below.

| Function | Suggested endpoint | Input | Returns | Who |
|---|---|---|---|---|
| session | GET /me | | User or null | any |
| login | POST /auth/login | email, password | User | public |
| signup | POST /auth/signup | name, email, password, prn, branch, year, div, phone | User | public |
| logout | POST /auth/logout | | null | signed in |
| updatePhone | PATCH /me | phone | null | student |
| requests | GET /requests | | Request[] | signed in |
| create | POST /requests | type, purpose | null | student |
| advance | POST /requests/:ref/advance | ref | null | staff, admin |
| reject | POST /requests/:ref/reject | ref, reason | null | staff, admin |
| collect | POST /requests/:ref/collect | ref, otp | null | staff, admin |
| students | GET /students | | User[] | office |
| approve | POST /students/:prn/approve | prn | null | staff, hod, principal in order; admin |
| addStaff | POST /staff | name, employeeId, email, role, department, phone, dateOfJoining | Staff member | admin |
| staffList | GET /staff | | Staff member[] | admin |
| notifications | GET /notifications | | {text, read}[] | signed in |
| readNotifications | POST /notifications/read | | null | signed in |
| verify | GET /verify/:code | code | fields object or null | public |
| ask | POST /assistant | question, history | string | any |

User: name, email, role, prn, branch, year, div, phone, approved (0-3).
Staff member: name, employeeId, email, role (`staff`, `hod`, or `principal`), department (empty for Principal if omitted), phone, dateOfJoining (date or null).
Request: ref, code, type, stage (-1 rejected, 0-3), prn, name, branch, purpose, date, reason, otp (owner only).

`addStaff` validates that employee IDs and college emails are unique, employee IDs contain only letters and numbers, mobile numbers contain exactly 10 digits, and an optional joining date is not in the future. Do not accept or store an individual password: the server must check the admin role and send each new staff member a secure link to set a password.

Server must: hash passwords, check roles (including admin-only access for `addStaff` and `staffList`), generate and rate-limit OTPs, use random verification codes (mock codes are predictable), and keep AI keys server-side.

## UI states per screen
| Screen | Loading | Empty | Error | Success |
|---|---|---|---|---|
| Login / signup | button says "Please wait…" | n/a | message in form | redirect by role |
| Dashboard / office | "Loading…" | "No requests match" | retry button | status message |
| Modals | button disabled | n/a | message in modal | modal closes, list reloads |
| Certificate | "Loading…" | "not available yet" | same | preview |
| Verify | "Checking…" | not-found card | error card | authentic card |

The mock holds demo data inside the API file. The assistant uses `VITE_API_URL` as its backend base URL. Other functions continue to use mock data. Use `fetch(url, {credentials:'include'})` for authenticated backend requests.

## AI assistant

`POST /assistant` is served by the Node backend. The frontend calls `${VITE_API_URL}/assistant`; `VITE_API_URL` is the backend base URL, for example `http://localhost:3001`.

Request:

```json
{
  "question": "How do I collect my document?",
  "history": [
    { "role": "user", "content": "When can I pick it up?" },
    { "role": "assistant", "content": "When it is Ready for Pickup." }
  ]
}
```

`question` is required and limited to 500 characters. `history` is optional; the server sends at most the last six messages to Gemini. Roles are `user` and `assistant`.

Success response (`200`):

```json
{ "answer": "Go to the Student Section during office hours and show your OTP at the counter." }
```

Errors use `{ "error": { "code": "...", "message": "..." } }`. Common codes include `INVALID_QUESTION`, `QUESTION_TOO_LONG`, `RATE_LIMIT_EXCEEDED` (`429`), `REQUEST_TIMEOUT` (`504`), `UPSTREAM_ERROR` (`502`), and `SERVER_ERROR` (`500`). Requests are limited to 10 per IP per minute. CORS is restricted to the exact origin configured by backend `ALLOWED_ORIGIN`.

The backend uses Google's free-tier `gemini-helium` model through the [Interactions API](https://ai.google.dev/gemini-api/docs/interactions-overview). It includes `backend/knowledge/campusdesk.md` in every system instruction and uses `store: false` for stateless calls. The Gemini API key belongs only in `backend/.env`.

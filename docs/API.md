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
| notifications | GET /notifications | | {text, read}[] | signed in |
| readNotifications | POST /notifications/read | | null | signed in |
| verify | GET /verify/:code | code | fields object or null | public |
| ask | POST /assistant | question, model | string | any |

User: name, email, role, prn, branch, year, div, phone, approved (0-3).
Request: ref, code, type, stage (-1 rejected, 0-3), prn, name, branch, purpose, date, reason, otp (owner only).

Server must: hash passwords, check roles, generate and rate-limit OTPs, use random verification codes (mock codes are predictable), and keep AI keys server-side.

## UI states per screen
| Screen | Loading | Empty | Error | Success |
|---|---|---|---|---|
| Login / signup | button says "Please wait…" | n/a | message in form | redirect by role |
| Dashboard / office | "Loading…" | "No requests match" | retry button | status message |
| Modals | button disabled | n/a | message in modal | modal closes, list reloads |
| Certificate | "Loading…" | "not available yet" | same | preview |
| Verify | "Checking…" | not-found card | error card | authentic card |

The mock holds demo data inside the API file. `VITE_API_URL` is reserved for the real server and is not read yet. Use `fetch(url, {credentials:'include'})`.

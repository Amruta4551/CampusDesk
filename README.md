# CampusDesk
React + Vite + Tailwind frontend on mock data.

    cd frontend
    npm install
    npm run dev

Open the address Vite prints (usually http://localhost:5173). Needs a current Node.js LTS.

Demo logins: aarav@, staff@, hod@, principal@, admin@campusdesk.edu, password `demo1234`.
Data is saved in the browser; clear site data to reset.

- Backend integration point: `frontend/src/api/index.js` (contract: `docs/API.md`)
- Pages: `frontend/src/pages`, shared parts: `frontend/src/components`
- Logo: `frontend/public/logo.png`. Replace placeholder contact details before publishing.
- Hosting: set the host to serve `index.html` for all routes.

# CampusDesk

CampusDesk is a React + Vite + Tailwind college document portal. Demo portal data is stored in the browser; the assistant uses the Node backend and Google's Gemini API.

## Run locally

Requires Node.js 20.6 or newer.

1. Create `backend/.env` locally (do not commit it) and set `GEMINI_API_KEY` and `ALLOWED_ORIGIN=http://localhost:5173`.
2. Start the backend in a terminal:

   ```sh
   cd backend
   npm start
   ```

3. In a second terminal, create `frontend/.env` locally and set `VITE_API_URL=http://localhost:3001`. Change the URL if the backend runs elsewhere.
4. Start the frontend:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

Open the address Vite prints (usually `http://localhost:5173`). Keep API keys only in `backend/.env`; never put them in the frontend.

Run backend tests with `cd backend && npm test`. Build the frontend with `cd frontend && npm run build`.

Demo logins: aarav@, staff@, hod@, principal@, admin@campusdesk.edu, password `demo1234`.

- Backend integration point: `frontend/src/api/index.js` (contract: `docs/API.md`)
- Pages: `frontend/src/pages`, shared parts: `frontend/src/components`
- Logo: `frontend/public/logo.png`. Replace placeholder contact details before publishing.
- Hosting: Netlify is configured in `netlify.toml` to build `frontend/` and publish `dist/`. Vercel uses `frontend/vercel.json`; set the Vercel Root Directory to `frontend`, use the Vite preset, build command `npm run build`, and output directory `dist`. Both configurations proxy `/api/*` to the backend and support client-side routes. Other hosts must serve `index.html` for all routes.

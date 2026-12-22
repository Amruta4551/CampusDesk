# CampusDesk assistant backend

The backend exposes `POST /assistant` and sends questions to Google's Gemini Interactions API. See [the API contract](../docs/API.md).

## Run locally

Requires Node.js 20.6 or newer.

1. Create `.env` locally and set `GEMINI_API_KEY` to a Google AI Studio API key and `ALLOWED_ORIGIN` to the exact frontend origin, such as `http://localhost:5173`. Keep `.env` out of version control.
4. Start the server:

   ```sh
   npm start
   ```

The server listens on port `3001` by default; set `PORT` to change it. Run `npm test` for the backend tests.

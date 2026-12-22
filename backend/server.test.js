import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createServer } from './server.js'

const servers = []

async function startServer(options = {}) {
  const server = createServer({
    apiKey: 'test-api-key',
    allowedOrigin: 'http://localhost:5173',
    ...options
  })
  servers.push(server)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  return `http://127.0.0.1:${server.address().port}`
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map(server => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  })))
})

test('sends the last six history messages and document instructions to Gemini', async () => {
  let request
  const baseUrl = await startServer({
    fetchImpl: async (url, options) => {
      request = { url, options }
      return {
        ok: true,
        json: async () => ({
          steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Short answer.' }] }]
        })
      }
    }
  })

  const history = Array.from({ length: 8 }, (_, index) => ({
    role: index % 2 ? 'assistant' : 'user',
    content: `message ${index}`
  }))
  const response = await fetch(`${baseUrl}/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Latest question', history })
  })

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { answer: 'Short answer.' })
  assert.equal(request.url, 'https://generativelanguage.googleapis.com/v1beta/interactions')
  assert.equal(request.options.headers['x-goog-api-key'], 'test-api-key')

  const body = JSON.parse(request.options.body)
  assert.equal(body.model, 'gemini-helium')
  assert.equal(body.store, false)
  assert.match(body.system_instruction, /Answer only with facts found/)
  assert.match(body.system_instruction, /Never ask for or reveal OTPs/)
  assert.match(body.system_instruction, /CampusDesk reference document:/)
  assert.equal(body.input.length, 7)
  assert.equal(body.input[0].content[0].text, 'message 2')
  assert.equal(body.input[5].content[0].text, 'message 7')
  assert.equal(body.input[6].content[0].text, 'Latest question')
})

test('rejects questions over 500 characters without calling Gemini', async () => {
  let called = false
  const baseUrl = await startServer({ fetchImpl: async () => { called = true } })
  const response = await fetch(`${baseUrl}/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'x'.repeat(501) })
  })

  assert.equal(response.status, 400)
  assert.equal((await response.json()).error.code, 'QUESTION_TOO_LONG')
  assert.equal(called, false)
})

test('allows only the configured CORS origin', async () => {
  const baseUrl = await startServer()
  const allowed = await fetch(`${baseUrl}/assistant`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:5173' }
  })
  assert.equal(allowed.status, 204)
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173')

  const response = await fetch(`${baseUrl}/assistant`, {
    method: 'OPTIONS',
    headers: { Origin: 'https://unexpected.example' }
  })

  assert.equal(response.status, 403)
  assert.equal((await response.json()).error.code, 'ORIGIN_NOT_ALLOWED')
  assert.equal(response.headers.get('access-control-allow-origin'), null)
})

test('returns a rate-limit error after the per-IP request allowance', async () => {
  const baseUrl = await startServer({ requestLimit: 1, fetchImpl: async () => ({ ok: true, json: async () => ({ output_text: 'ok' }) }) })
  const ask = () => fetch(`${baseUrl}/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'How do I verify a document?' })
  })

  assert.equal((await ask()).status, 200)
  const limited = await ask()
  assert.equal(limited.status, 429)
  assert.equal((await limited.json()).error.code, 'RATE_LIMIT_EXCEEDED')
})

test('returns a timeout error when Gemini does not respond in time', async () => {
  const baseUrl = await startServer({
    fetchImpl: async () => {
      throw Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    }
  })
  const response = await fetch(`${baseUrl}/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'How do I verify a document?' })
  })

  assert.equal(response.status, 504)
  assert.equal((await response.json()).error.code, 'REQUEST_TIMEOUT')
})

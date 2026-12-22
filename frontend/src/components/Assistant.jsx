import { useState } from 'react'
import { MessageCircle, X } from 'lucide-react'
import api from '../api'

export default function Assistant() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)

  async function sendQuestion(event) {
    event.preventDefault()
    const text = question.trim()
    if (!text || busy) return

    setQuestion('')
    setBusy(true)
    setMessages(current => [...current, { role: 'user', content: text }])
    try {
      const history = messages.filter(message => !message.error).slice(-6)
      const answer = await api.ask({ question: text, history })
      setMessages(current => [...current, { role: 'assistant', content: answer }])
    } catch (error) {
      setMessages(current => [...current, {
        role: 'assistant',
        content: error.message || 'Sorry, the assistant is unavailable right now. Please try again shortly.',
        error: true
      }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="noprint">
      {open && (
        <div className="card fixed right-4 bottom-20 z-40 grid w-[min(340px,92vw)] gap-3 shadow-2xl">
          <b>CampusDesk Assistant</b>
          <div aria-live="polite" aria-relevant="additions" className="max-h-52 overflow-auto text-sm">
            {!messages.length && <p className="mb-2">Ask about college documents, pickup, or verification.</p>}
            {messages.map((message, index) => (
              <p key={index} className="mb-2">
                <b>{message.role === 'user' ? 'You: ' : 'Assistant: '}</b>{message.content}
              </p>
            ))}
            {busy && <p role="status" className="mb-2">Assistant is typing…</p>}
          </div>
          <form onSubmit={sendQuestion} className="grid gap-3">
            <label className="grid gap-1 text-sm font-semibold">
              Your question
              <input
                name="question"
                value={question}
                onChange={event => setQuestion(event.target.value)}
                maxLength={500}
                required
                placeholder="Ask a question"
              />
            </label>
            <button className="btn p justify-center" disabled={busy || !question.trim()}>
              {busy ? 'Please wait…' : 'Send'}
            </button>
          </form>
        </div>
      )}
      <button className="btn p fixed! right-4 bottom-4 z-40" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Assistant">{open ? <X /> : <MessageCircle />}</button>
    </div>
  )
}

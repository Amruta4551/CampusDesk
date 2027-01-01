import { useState } from 'react'
import { MessageCircle, X } from 'lucide-react'

const RULES = [
  {
    keywords: ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening'],
    reply:
      'Hello! I can help with applying for documents, timelines, OTP pickup, tracking, rejections, certificate verification, and office contact details.',
  },
  {
    keywords: ['bonafide'],
    reply:
      'Bonafide Certificate: Apply from Student Portal → Apply for Document → Bonafide Certificate. Estimated turnaround is 2 working days.',
  },
  {
    keywords: ['transcript'],
    reply:
      'Transcript: Apply from Student Portal → Apply for Document → Transcript. Estimated turnaround is 7 working days.',
  },
  {
    keywords: ['id card', 'id reissue', 'identity card'],
    reply:
      'ID Card Reissue: Apply from Student Portal → Apply for Document → ID Card Reissue. Estimated turnaround is 5 working days.',
  },
  {
    keywords: ['fee receipt', 'receipt'],
    reply:
      'Fee Receipt Copy: Apply from Student Portal → Apply for Document → Fee Receipt Copy. Estimated turnaround is 1 working day.',
  },
  {
    keywords: ['no-dues', 'no dues', 'clearance'],
    reply:
      'No-Dues Certificate: Apply from Student Portal → Apply for Document → No-Dues Certificate. Estimated turnaround is 3 working days.',
  },
  {
    keywords: ['apply', 'request', 'new application', 'how to get'],
    reply:
      'To apply: Log in → Student Portal → Apply for Document → choose a certificate → fill in required details & upload files → Submit Application. Duplicate active requests for the same document are blocked automatically.',
  },
  {
    keywords: ['time', 'long', 'days', 'turnaround', 'duration', 'when'],
    reply:
      'Typical processing times: Fee Receipt Copy (1 day), Bonafide (2 days), No-Dues (3 days), ID Card Reissue (5 days), Transcript (7 days). Each card also displays its estimated working days before you apply.',
  },
  {
    keywords: ['otp', 'pickup', 'collect', 'handover', 'counter', 'code'],
    reply:
      'For hard-copy documents marked Ready for Pickup: open Student Portal → Issued Documents (or My Applications) → click Generate OTP. Show that 6-digit OTP at the college office counter to collect your document.',
  },
  {
    keywords: ['download', 'pdf', 'soft copy', 'online copy'],
    reply:
      'For soft-copy documents: once issued, open Student Portal → Issued Documents (or My Applications) and click Download PDF.',
  },
  {
    keywords: ['verify', 'qr', 'scan', 'authentic', 'fake', 'check certificate'],
    reply:
      'To verify any issued CampusDesk certificate, go to the Verify page (/verify), enter the Document Number (e.g. BONAFIDE-2026-A1B2C3), or click Scan QR to scan the code on the PDF.',
  },
  {
    keywords: ['track', 'status', 'progress', 'stage', 'pending', 'approved'],
    reply:
      'Track your request under Student Portal → My Applications. You can filter by All, Pending, Accepted / Issued, or Rejected, and click View to see each approval stage and remarks.',
  },
  {
    keywords: ['reject', 'rejected', 'resubmit', 'reapply', 'cancel'],
    reply:
      'If an application is rejected, check the rejection reason on its card in My Applications. You can then apply again for that document once rejected or cancelled. Pending applications can also be cancelled from My Applications.',
  },
  {
    keywords: ['password', 'forgot', 'reset', 'login', 'sign up', 'signup', 'account'],
    reply:
      'Students can create an account on the Login page using Sign Up. If you forgot your password, contact the college office to have it reset.',
  },
  {
    keywords: ['contact', 'phone', 'call', 'email', 'office', 'address', 'visit', 'help', 'timing'],
    reply:
      'College Office: Student Section, Administrative Building, Sinhgad Institute, Pune. Phone: +91 20 2690 6244 (Mon–Sat, 10:00 am – 4:00 pm). Email: support@campusdesk.edu.',
  },
  {
    keywords: ['thank', 'thanks'],
    reply: "You're welcome! Let me know if you need help with anything else.",
  },
]

function getRuleBasedReply(input) {
  const text = String(input || '').trim().toLowerCase()
  for (const rule of RULES) {
    if (rule.keywords.some(keyword => text.includes(keyword))) {
      return rule.reply
    }
  }
  return 'I can help with CampusDesk documents (Bonafide, Transcript, ID Card, Fee Receipt, No-Dues), applying, processing times, OTP pickup, downloading PDFs, tracking, rejections, verification (/verify), and office contact details.'
}

export default function Assistant() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)

  function sendQuestion(event) {
    event.preventDefault()
    const text = question.trim()
    if (!text || busy) return

    setQuestion('')
    setBusy(true)
    setMessages(current => [...current, { role: 'user', content: text }])

    const answer = getRuleBasedReply(text)
    setTimeout(() => {
      setMessages(current => [...current, { role: 'assistant', content: answer }])
      setBusy(false)
    }, 200)
  }

  return (
    <div className="noprint">
      {open && (
        <div className="assistant-panel card fixed z-40 shadow-2xl">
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
      <button
        className="assistant-fab btn p fixed!"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? 'Close assistant' : 'Open assistant'}
      >
        {open ? <X /> : <MessageCircle />}
      </button>
    </div>
  )
}

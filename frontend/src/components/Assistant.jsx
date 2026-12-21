import { useState } from 'react'
import { MessageCircle, X } from 'lucide-react'
import api from '../api'
import { Form } from './ui'

export default function Assistant() {
  const [open, setOpen] = useState(false)
  const [model, setModel] = useState('Claude Opus 5.5')
  const [log, setLog] = useState([])
  return (
    <div className="noprint">
      {open && (
        <div className="card fixed right-4 bottom-20 z-40 grid w-[min(340px,92vw)] gap-3 shadow-2xl">
          <b>CampusDesk Assistant</b>
          <select value={model} onChange={e => setModel(e.target.value)} aria-label="Model"><option>Claude Opus 5.5</option><option>GPT 6 Luna</option></select>
          <div aria-live="polite" className="max-h-52 overflow-auto text-sm">{log.length ? log.map((t, i) => <p key={i} className="mb-2">{t}</p>) : <p>Ask about documents, OTP pickup or verification. Demo answers only.</p>}</div>
          <Form label="Send" fields={[['question', 'Your question']]} submit={async d => { const a = await api.ask({ ...d, model }); setLog(l => [...l, 'You: ' + d.question, a]) }} />
        </div>
      )}
      <button className="btn p fixed! right-4 bottom-4 z-40" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Assistant">{open ? <X /> : <MessageCircle />}</button>
    </div>
  )
}

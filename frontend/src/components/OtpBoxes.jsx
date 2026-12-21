import { useState } from 'react'

/** Six digit boxes with paste and backspace support. */
export default function OtpBoxes({ submit }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  return (
    <form onSubmit={e => { e.preventDefault(); submit(code).catch(x => setError(x.message)) }}>
      <label className="relative flex justify-center gap-2">
        {[0, 1, 2, 3, 4, 5].map(i => <span key={i} className={`grid h-12 w-10 place-items-center rounded-lg border-2 bg-white text-xl font-bold ${i === code.length ? 'border-(--accent)' : 'border-(--line)'}`}>{code[i]}</span>)}
        <input autoFocus inputMode="numeric" autoComplete="off" aria-label="6-digit code" className="absolute inset-0 opacity-0" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }} />
      </label>
      {error && <p role="alert" className="mt-2 text-(--red)">{error}</p>}
      <button className="btn p mt-4 w-full justify-center" disabled={code.length < 6}>Verify and mark collected</button>
    </form>
  )
}

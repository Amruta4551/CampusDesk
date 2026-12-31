import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api'
import './student.css'

const formatDate = value => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export default function VerifyCertificate() {
  const { documentId: routeDocId } = useParams()
  const [inputId, setInputId] = useState(routeDocId || '')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function runVerification(idToCheck) {
    const clean = String(idToCheck || '').trim()
    if (!clean) {
      setError('Enter a Document Number or Verification ID.')
      setResult(null)
      return
    }
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const data = await api.verifyIssuedDocument(clean)
      setResult(data)
    } catch (err) {
      setError(err.message || 'No matching certificate found.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (routeDocId) {
      setInputId(routeDocId)
      runVerification(routeDocId)
    }
  }, [routeDocId])

  function handleSubmit(e) {
    e.preventDefault()
    runVerification(inputId)
  }

  const departmentName =
    result?.student?.department?.name ||
    (typeof result?.student?.department === 'string' ? result.student.department : '') ||
    result?.student?.departmentId?.name ||
    '—'

  return (
    <div className="min-h-screen">
      <header className="max-w-3xl mx-auto px-4 pt-6 flex items-center justify-between">
        <Link to="/" className="font-bold text-lg">
          CampusDesk
        </Link>
        <Link to="/login" className="text-sm font-semibold underline">
          Login
        </Link>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 grid gap-5">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold">Verify Certificate</h1>
          <p className="text-sm opacity-75">
            Enter a Document Number (for example, BONAFIDE-2026-A1B2C3) or scan the QR code on an issued PDF.
          </p>
        </div>

        <section className="card office-department-panel">
          <form onSubmit={handleSubmit} className="office-department-search office-department-search--no-add">
            <input
              type="text"
              value={inputId}
              onChange={e => setInputId(e.target.value)}
              placeholder="Document Number or Verification ID"
              aria-label="Document Number or Verification ID"
            />
            <div className="office-department-search-actions office-department-search-actions--single">
              <button type="submit" className="btn p" disabled={loading}>
                {loading ? 'Checking…' : 'Verify'}
              </button>
            </div>
          </form>
        </section>

        {error && (
          <section className="card office-department-panel">
            <p role="alert" className="font-semibold text-(--red)">
              {error}
            </p>
          </section>
        )}

        {result && (
          <section className="card office-department-panel grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <h2 className="text-lg font-bold">
                {result.certificate?.name || 'Issued Certificate'}
              </h2>
              <span className={`admin-status-badge${result.isValid ? ' is-active' : ''}`}>
                {result.isValid ? 'Valid' : result.status || 'Invalid'}
              </span>
            </div>

            <div className="grid gap-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className="opacity-75">Document Number</span>
                <span className="font-mono font-semibold">{result.documentNumber || '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="opacity-75">Issued On</span>
                <span>{formatDate(result.issuedAt)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="opacity-75">Student Name</span>
                <span className="font-semibold">{result.student?.name || '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="opacity-75">PRN</span>
                <span>{result.student?.prn || '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="opacity-75">Department</span>
                <span>{departmentName}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="opacity-75">Delivery Mode</span>
                <span>
                  {result.certificate?.deliveryMode === 'HARD_COPY' ? 'Hard Copy' : 'Soft Copy'}
                </span>
              </div>
              {!result.isValid && result.revocationReason && (
                <div className="flex justify-between gap-4 text-(--red) font-semibold">
                  <span>Revocation Reason</span>
                  <span>{result.revocationReason}</span>
                </div>
              )}
            </div>

            {result.isValid && result.fileUrl && (
              <div className="flex justify-end pt-2">
                <a
                  href={result.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn p"
                >
                  Open Official PDF
                </a>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

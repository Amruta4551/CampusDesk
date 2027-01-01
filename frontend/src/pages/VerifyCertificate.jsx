import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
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

function extractDocumentId(rawValue) {
  const trimmed = String(rawValue || '').trim()
  if (!trimmed) return ''

  try {
    const url = new URL(trimmed)
    const parts = url.pathname.split('/').filter(Boolean)
    const verifyIdx = parts.findIndex(p => p.toLowerCase() === 'verify')
    if (
      verifyIdx !== -1 &&
      parts[verifyIdx + 1] &&
      parts[verifyIdx + 1].toLowerCase() !== 'scan'
    ) {
      return decodeURIComponent(parts[verifyIdx + 1])
    }
    return (
      url.searchParams.get('documentId') ||
      url.searchParams.get('doc') ||
      url.searchParams.get('docNumber') ||
      trimmed
    )
  } catch {
    return trimmed
  }
}

export default function VerifyCertificate({ scanMode = false }) {
  const { documentId: routeDocId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const videoRef = useRef(null)

  const usesIssuedVerifyPrefix = location.pathname.startsWith('/issued-document/verify')
  const buildVerifyPath = docId =>
    usesIssuedVerifyPrefix
      ? `/issued-document/verify/${encodeURIComponent(docId)}`
      : `/verify/${encodeURIComponent(docId)}`

  const [inputId, setInputId] = useState(routeDocId || '')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [scannerOpen, setScannerOpen] = useState(Boolean(scanMode))
  const [scannerError, setScannerError] = useState('')
  const [cameraReady, setCameraReady] = useState(false)

  async function runVerification(idToCheck) {
    const clean = extractDocumentId(idToCheck)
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
      const clean = extractDocumentId(routeDocId)
      setInputId(clean)
      setScannerOpen(false)
      runVerification(clean)
    }
  }, [routeDocId])

  useEffect(() => {
    if (scanMode) {
      setScannerOpen(true)
    }
  }, [scanMode])

  useEffect(() => {
    if (!scannerOpen) {
      setCameraReady(false)
      return
    }

    let stream
    let frameId
    let cancelled = false

    async function startCamera() {
      setScannerError('')
      setCameraReady(false)

      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerError(
          'Camera access is not available in this browser. Enter the Document Number manually.'
        )
        return
      }

      const Detector = window.BarcodeDetector
      if (!Detector) {
        setScannerError(
          'QR camera scanning is not supported in this browser. Enter the Document Number manually.'
        )
        return
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (cancelled) return

        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play()
        if (cancelled) return
        setCameraReady(true)

        const detector = new Detector({ formats: ['qr_code', 'code_128', 'data_matrix'] })

        const scanFrame = async () => {
          if (cancelled || !videoRef.current) return
          try {
            const codes = await detector.detect(videoRef.current)
            if (codes?.length > 0) {
              const extracted = extractDocumentId(codes[0].rawValue)
              if (extracted) {
                setScannerOpen(false)
                setCameraReady(false)
                setInputId(extracted)
                navigate(buildVerifyPath(extracted), { replace: true })
                runVerification(extracted)
                return
              }
            }
          } catch {
            // Keep scanning frames
          }
          frameId = requestAnimationFrame(scanFrame)
        }

        frameId = requestAnimationFrame(scanFrame)
      } catch {
        if (!cancelled) {
          setCameraReady(false)
          setScannerError(
            'Could not open camera. Check permissions or enter the Document Number manually.'
          )
        }
      }
    }

    startCamera()

    return () => {
      cancelled = true
      setCameraReady(false)
      if (frameId) cancelAnimationFrame(frameId)
      if (stream) stream.getTracks().forEach(track => track.stop())
    }
  }, [scannerOpen, navigate, usesIssuedVerifyPrefix])

  function handleSubmit(e) {
    e.preventDefault()
    const clean = extractDocumentId(inputId)
    setInputId(clean)
    if (clean) {
      navigate(buildVerifyPath(clean), { replace: true })
    }
    runVerification(clean)
  }

  const departmentName =
    result?.student?.department?.name ||
    (typeof result?.student?.department === 'string' ? result.student.department : '') ||
    result?.student?.departmentId?.name ||
    '—'

  return (
    <div className="min-h-screen">
      <header>
        <div
          className="wrap nav"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Link className="brand" to="/" aria-label="CampusDesk home">
            <img className="logo" src="/logo.png" alt="" />
            <span>
              <b>CampusDesk</b>
              <small>College Document Portal</small>
            </span>
          </Link>
          <div className="acts" style={{ marginLeft: 'auto' }}>
            <Link className="login-link" to="/login">
              Login
            </Link>
            <Link className="btn p" to="/login?signup">
              Sign Up
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 grid gap-5">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold">Verify Certificate</h1>
          <p className="text-sm opacity-75">
            Enter a Document Number (for example, BONAFIDE-2026-A1B2C3) or scan the QR code on an
            issued PDF.
          </p>
        </div>

        <section className="card office-department-panel grid gap-4">
          <form onSubmit={handleSubmit} className="office-department-search">
            <input
              type="text"
              value={inputId}
              onChange={e => setInputId(e.target.value)}
              placeholder="Document Number or Verification ID"
              aria-label="Document Number or Verification ID"
            />
            <div className="office-department-search-actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setScannerError('')
                  setScannerOpen(prev => !prev)
                }}
              >
                {scannerOpen ? 'Close Camera' : 'Scan QR'}
              </button>
              <button type="submit" className="btn p" disabled={loading}>
                {loading ? 'Checking…' : 'Verify'}
              </button>
            </div>
          </form>

          {scannerOpen && (
            <div className="grid gap-2">
              <video
                ref={videoRef}
                playsInline
                muted
                style={{
                  display: cameraReady ? 'block' : 'none',
                  width: '100%',
                  maxHeight: '320px',
                  borderRadius: '10px',
                  backgroundColor: '#111',
                  objectFit: 'cover',
                }}
              />
              {scannerError && (
                <p role="alert" className="text-sm font-semibold text-(--red)" style={{ margin: 0 }}>
                  {scannerError}
                </p>
              )}
            </div>
          )}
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

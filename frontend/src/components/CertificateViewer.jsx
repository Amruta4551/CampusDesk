import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import template from "../templates/certificate-template.html?raw"
import './CertificateViewer.css'

const PAPER_WIDTH = 794
const PAPER_HEIGHT = 1123
const FRAME_WIDTH = PAPER_WIDTH + 60
const FRAME_HEIGHT = PAPER_HEIGHT + 60 + 35

function createDocument(data) {
  if (data === undefined) return template

  const json = JSON.stringify(data)
  if (json === undefined) {
    throw new TypeError('Certificate data must be JSON serializable.')
  }

  const setup = `<script>window.CERTIFICATE_DATA = ${json.replace(/</g, '\\u003c')};</script>\n`
  return template.replace(/<script\b/i, scriptTag => `${setup}${scriptTag}`)
}

export default function CertificateViewer({ data }) {
  const dialogRef = useRef(null)
  const frameRef = useRef(null)
  const stageRef = useRef(null)
  const frameReadyRef = useRef(false)
  const printRequestedRef = useRef(false)
  const [frameMounted, setFrameMounted] = useState(false)
  const [frameReady, setFrameReady] = useState(false)
  const [printPending, setPrintPending] = useState(false)
  const [stageWidth, setStageWidth] = useState(FRAME_WIDTH)
  const srcDoc = useMemo(() => createDocument(data), [data])
  const scale = Math.min(1, (stageWidth || FRAME_WIDTH) / FRAME_WIDTH)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return undefined

    const observer = new ResizeObserver(() => {
      if (stage.clientWidth) setStageWidth(stage.clientWidth)
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [frameMounted])

  useLayoutEffect(() => {
    frameReadyRef.current = false
    setFrameReady(false)
  }, [srcDoc])

  function openViewer() {
    setFrameMounted(true)
    if (!dialogRef.current?.open) dialogRef.current?.showModal()
  }

  function closeViewer() {
    printRequestedRef.current = false
    setPrintPending(false)
    dialogRef.current?.close()
  }

  function printFrame() {
    const frameDocument = frameRef.current?.contentDocument
    const frameWindow = frameRef.current?.contentWindow
    if (!frameDocument?.head || !frameWindow) return

    if (!frameDocument.getElementById('certificate-print-adjustments')) {
      const style = frameDocument.createElement('style')
      style.id = 'certificate-print-adjustments'
      style.textContent = '@media print { .bottom-note { display: none !important; } }'
      frameDocument.head.append(style)
    }

    frameWindow.focus()
    frameWindow.print()
  }

  function printWhenReady() {
    if (!printRequestedRef.current || !frameReadyRef.current || !dialogRef.current?.open) return

    printRequestedRef.current = false
    setPrintPending(false)
    requestAnimationFrame(() => {
      if (dialogRef.current?.open && frameReadyRef.current) printFrame()
    })
  }

  function downloadPdf() {
    printRequestedRef.current = true
    setPrintPending(true)
    openViewer()
    printWhenReady()
  }

  function handleFrameLoad() {
    const frameDocument = frameRef.current?.contentDocument
    if (frameDocument?.head && !frameDocument.getElementById('certificate-viewer-adjustments')) {
      const style = frameDocument.createElement('style')
      style.id = 'certificate-viewer-adjustments'
      style.textContent = `
        .specimen,
        .approval-section,
        .bottom-note { display: none !important; }
        .certificate-viewer-signoff {
          display: flex !important;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          margin-top: 42px !important;
          padding: 12px 0 16px !important;
          border-top: 0 !important;
          border-bottom: 2px solid var(--gold) !important;
        }
        .certificate-viewer-signoff__stamp {
          display: flex;
          flex: none;
          flex-direction: column;
          align-items: center;
          gap: 6px;
          text-align: center;
        }
        .certificate-viewer-signoff__seal {
          display: grid;
          width: 104px;
          height: 104px;
          place-items: center;
          overflow: hidden;
          border: 3px double var(--brown);
          border-radius: 50%;
          background: var(--paper);
        }
        .certificate-viewer-signoff__seal img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          mix-blend-mode: multiply;
        }
        .certificate-viewer-signoff__sample {
          color: var(--brown);
          font: bold 7px Arial, sans-serif;
          letter-spacing: .5px;
          text-transform: uppercase;
        }
        .certificate-viewer-signoff__verification {
          display: flex;
          width: 120px;
          flex: none;
          flex-direction: column;
          align-items: center;
          gap: 5px;
        }
        .certificate-viewer-signoff__verification .qr-wrapper {
          width: 82px;
        }
        .certificate-viewer-signoff__verification .qr-wrapper img {
          width: 82px;
          height: 82px;
        }
        .certificate-viewer-signoff__verification .code-block {
          width: 100%;
        }
        .certificate-viewer-signoff__verification .code-block strong {
          padding: 3px 4px;
          font-size: 11px;
        }
        .certificate-viewer-signoff__authorized {
          display: flex;
          width: 220px;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }
        .certificate-viewer-signoff__signature-label {
          color: var(--muted-brown);
          font: italic 18px Georgia, serif;
        }
        .certificate-viewer-signoff__signature {
          display: block;
          width: 180px;
          height: 100px;
          object-fit: cover;
          object-position: center;
          mix-blend-mode: multiply;
          opacity: .38;
        }
        .certificate-viewer-signoff__rule {
          width: 100%;
          margin: -4px 0 7px;
          border-bottom: 2px solid var(--muted-brown);
        }
        .certificate-viewer-signoff__role {
          color: var(--brown);
          font: bold 10px Arial, sans-serif;
        }
        .certificate-viewer-signoff__institution {
          margin-top: 3px;
          color: var(--muted-brown);
          font: 8px Arial, sans-serif;
        }
      `
      frameDocument.head.append(style)

      const footer = frameDocument.querySelector('.footer')
      if (footer) {
        const stamp = frameDocument.createElement('div')
        stamp.className = 'certificate-viewer-signoff__stamp'

        const seal = frameDocument.createElement('div')
        seal.className = 'certificate-viewer-signoff__seal'
        const stampImage = frameDocument.createElement('img')
        stampImage.src = '/certificate-stamp.svg'
        stampImage.alt = 'Sample institutional stamp'
        seal.append(stampImage)

        const sampleLabel = frameDocument.createElement('div')
        sampleLabel.className = 'certificate-viewer-signoff__sample'
        sampleLabel.textContent = 'SAMPLE STAMP - NOT VALID'
        stamp.append(seal, sampleLabel)

        const authorized = frameDocument.createElement('div')
        authorized.className = 'certificate-viewer-signoff__authorized'
        const signatureLabel = frameDocument.createElement('div')
        signatureLabel.className = 'certificate-viewer-signoff__signature-label'
        signatureLabel.textContent = 'Sample Signature'

        const signatureImage = frameDocument.createElement('img')
        signatureImage.className = 'certificate-viewer-signoff__signature'
        signatureImage.src = '/certificate-signature.png'
        signatureImage.alt = 'Sample signature'

        const rule = frameDocument.createElement('div')
        rule.className = 'certificate-viewer-signoff__rule'
        const role = frameDocument.createElement('div')
        role.className = 'certificate-viewer-signoff__role'
        role.textContent = 'Authorized Signature'
        const institution = frameDocument.createElement('div')
        institution.className = 'certificate-viewer-signoff__institution'
        institution.textContent = 'Sinhgad Academy of Engineering'
        authorized.append(signatureLabel, signatureImage, rule, role, institution)

        footer.classList.add('certificate-viewer-signoff')
        const verification = frameDocument.createElement('div')
        verification.className = 'certificate-viewer-signoff__verification'
        const qrWrapper = footer.querySelector('.qr-wrapper')
        const codeBlock = footer.querySelector('.code-block')
        if (!qrWrapper || !codeBlock) {
          throw new Error('Certificate template is missing its QR verification elements.')
        }
        verification.append(qrWrapper, codeBlock)
        footer.replaceChildren(stamp, verification, authorized)
      }
    }

    frameReadyRef.current = true
    setFrameReady(true)
    printWhenReady()
  }

  function handleClose() {
    printRequestedRef.current = false
    setPrintPending(false)
  }

  return (
    <div className="certificate-viewer">
      <div className="certificate-viewer__actions">
        <button className="btn g sm" type="button" onClick={openViewer}>View PDF</button>
        <button className="btn p sm" type="button" onClick={downloadPdf} disabled={printPending}>
          {printPending ? 'Preparing PDF…' : 'Download PDF'}
        </button>
      </div>

      <dialog
        ref={dialogRef}
        className="certificate-viewer__dialog"
        aria-label="Certificate preview"
        onClose={handleClose}
      >
        <div className="certificate-viewer__dialog-header">
          <div>
            <h2>Certificate preview</h2>
            <p>Sample certificate design</p>
          </div>
          <button
            className="certificate-viewer__close"
            type="button"
            onClick={closeViewer}
            aria-label="Close certificate preview"
          >
            <X size={20} />
          </button>
        </div>

        {frameMounted && (
          <div className="certificate-viewer__stage" ref={stageRef}>
            <div
              className="certificate-viewer__viewport"
              style={{ width: FRAME_WIDTH * scale, height: FRAME_HEIGHT * scale }}
            >
              <iframe
                ref={frameRef}
                className="certificate-viewer__frame"
                title="Sample certificate"
                srcDoc={srcDoc}
                onLoad={handleFrameLoad}
                style={{
                  width: FRAME_WIDTH,
                  height: FRAME_HEIGHT,
                  transform: `scale(${scale})`
                }}
              />
            </div>
          </div>
        )}
        {frameMounted && !frameReady && <p className="certificate-viewer__loading" role="status">Loading certificate…</p>}
      </dialog>
    </div>
  )
}

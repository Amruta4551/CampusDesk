// Generated from the supplied landing page design
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { VerifyForm } from '../components/ui'

export default function Landing() {
  const [loginOpen, setLoginOpen] = useState(false)
  const loginRef = useRef(null)

  useEffect(() => {
    if (!loginOpen) return
    const onPointerDown = (e) => {
      if (loginRef.current && !loginRef.current.contains(e.target)) setLoginOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLoginOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [loginOpen])

  return (<>
<svg width="0" height="0" style={{position:'absolute'}} aria-hidden="true">
<defs>
<symbol id="cap" viewBox="0 0 24 24"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></symbol>
<symbol id="shield" viewBox="0 0 24 24"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></symbol>
<symbol id="file" viewBox="0 0 24 24"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/></symbol>
<symbol id="bell" viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></symbol>
<symbol id="chat" viewBox="0 0 24 24"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></symbol>
<symbol id="lock" viewBox="0 0 24 24"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></symbol>
<symbol id="down" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></symbol>
<symbol id="up" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></symbol>
<symbol id="phone" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></symbol>
<symbol id="mail" viewBox="0 0 24 24"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></symbol>
<symbol id="clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></symbol>
<symbol id="pin" viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></symbol>
<symbol id="ok" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></symbol>
<symbol id="x" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></symbol>
<symbol id="act" viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></symbol>
<symbol id="user" viewBox="0 0 24 24"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></symbol>
<symbol id="arr" viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></symbol>
<symbol id="clip" viewBox="0 0 24 24"><rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01"/></symbol>
<symbol id="id" viewBox="0 0 24 24"><path d="M16 10h2M16 14h2M6.17 15a3 3 0 0 1 5.66 0"/><circle cx="9" cy="11" r="2"/><rect x="2" y="5" width="20" height="14" rx="2"/></symbol>
<symbol id="rcpt" viewBox="0 0 24 24"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/></symbol>
<symbol id="cert" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M15.48 12.89 17 22l-5-3-5 3 1.52-9.11"/></symbol>
<symbol id="book" viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></symbol>
<symbol id="users" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></symbol>
<symbol id="chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
</defs>
</svg>

<header>
  <div className="wrap nav">
    <a className="brand" href="#top" aria-label="CampusDesk home"><img className="logo" src="/logo.png" alt="" />
      <span><b>CampusDesk</b><small>College Document Portal</small></span>
    </a>
    <nav className="links" aria-label="Main">
      <a href="#top">Home</a>
      <a href="#how">How it works</a>
      <div className="dd"><a href="#documents">Documents<svg className="i"><use href="#chev"/></svg></a>
        <div className="menu">
          <a href="#documents"><svg className="i"><use href="#cert"/></svg>Bonafide Certificate</a>
          <a href="#documents"><svg className="i"><use href="#book"/></svg>Transcript</a>
          <a href="#documents"><svg className="i"><use href="#id"/></svg>ID Card Reissue</a>
          <a href="#documents"><svg className="i"><use href="#rcpt"/></svg>Fee Receipt Copy</a>
          <a href="#documents"><svg className="i"><use href="#ok"/></svg>No-Dues Certificate</a>
        </div>
      </div>
      <a href="#features">Features</a><a href="#verify">Verify</a>
      <a href="#faq">FAQ</a>
      <a href="#contact">Contact</a>
    </nav>
    <div className="acts">
      <div className={`dd${loginOpen ? ' open' : ''}`} ref={loginRef}>
        <button type="button" aria-haspopup="true" aria-expanded={loginOpen} onClick={() => setLoginOpen(o => !o)}>Login<svg className="i"><use href="#chev"/></svg></button>
        <div className="menu">
          <Link to="/login" onClick={() => setLoginOpen(false)}><svg className="i"><use href="#cap"/></svg>Student Login</Link>
          <Link to="/login" onClick={() => setLoginOpen(false)}><svg className="i"><use href="#shield"/></svg>Admin Login</Link>
        </div>
      </div>
      <Link className="btn p" to="/login?signup">Sign Up</Link>
    </div>
  </div>
</header>

<main id="top">
  <div className="hero"><div className="wrap hgrid">
    <div>
      <span className="pill">WELCOME TO CAMPUSDESK</span>
      <h1>Click. Apply. <em>Done.</em></h1>
      <p className="lead">The college's digital desk for official documents. Apply for a bonafide, transcript or ID reissue from your phone, follow it step by step, and collect it with a one-time code.</p>
      <div className="cta">
        <Link className="btn p" to="/login?signup">Create a student account<svg className="i"><use href="#arr"/></svg></Link>
        <Link className="btn g" to="/login">Student Login</Link>
      </div>
      <ul className="ticks">
        <li><svg className="i"><use href="#ok"/></svg>No queues</li>
        <li><svg className="i"><use href="#ok"/></svg>Live tracking</li>
        <li><svg className="i"><use href="#ok"/></svg>OTP-verified handover</li>
      </ul>
    </div>
    <div className="win" role="img" aria-label="Preview of the CampusDesk student dashboard">
      <div className="bar"><i></i><i></i><i></i><span>campusdesk / track-request</span></div>
      <div className="pane">
        <div className="reqhead"><div><h3>Bonafide Certificate</h3><small>Ref CD-2026-0042</small></div><span className="b t">Ready for Pickup</span></div>
        <ol className="tl">
          <li className="done"><span className="dot">✓</span><b>Requested</b><small>10 Oct, 9:12 am</small></li>
          <li className="done"><span className="dot">✓</span><b>Processing</b><small>10 Oct, 2:40 pm · Approved by admin</small></li>
          <li className="now"><span className="dot">3</span><b>Ready for pickup</b><small>11 Oct, 11:05 am · OTP generated</small>
            <div className="otp"><small>Show this code at the college office</small><strong>482 917</strong></div></li>
          <li className="todo"><span className="dot">4</span><b>Collected</b><small>Pending OTP check at the college</small></li>
        </ol>
      </div>
    </div>
  </div></div>

  <div className="facts"><div className="wrap">
    <div><svg className="i"><use href="#file"/></svg><b>5</b><span>document types</span></div>
    <div><svg className="i"><use href="#act"/></svg><b>4</b><span>tracked stages</span></div>
    <div><svg className="i"><use href="#lock"/></svg><b>6-digit</b><span>OTP at handover</span></div>
    <div><svg className="i"><use href="#users"/></svg><b>2</b><span>role-based portals</span></div>
  </div></div>

  <section id="why"><div className="wrap">
    <div className="head"><h2>Document requests, without the runaround</h2><p>Most colleges still handle requests by hand. CampusDesk fixes the problems students run into.</p></div>
    <div className="g2 problem">
      <div className="card no"><h3>Without CampusDesk</h3>
        <ul><li><svg className="i"><use href="#x"/></svg>Paper forms and repeated trips to the office</li><li><svg className="i"><use href="#x"/></svg>No way to know if a request was even seen</li><li><svg className="i"><use href="#x"/></svg>Disputes about whether a document was handed over</li></ul></div>
      <div className="card yes"><h3>With CampusDesk</h3>
        <ul><li><svg className="i"><use href="#ok"/></svg>One online form with the papers attached</li><li><svg className="i"><use href="#ok"/></svg>A live timeline and a notification at every step</li><li><svg className="i"><use href="#ok"/></svg>OTP verification and a time-stamped record of collection</li></ul></div>
    </div>
  </div></section>

  <section id="how" className="alt"><div className="wrap">
    <div className="head"><h2>Your request, step by step</h2><p>The full CampusDesk workflow, from login to handover.</p></div>
    <div className="flow">
      <div className="node"><div className="ic"><svg className="i"><use href="#user"/></svg></div><small>Step 1</small><h3>Student login</h3><p>Log in with your PRN or email and password.</p></div>
      <div className="node"><div className="ic"><svg className="i"><use href="#file"/></svg></div><small>Step 2</small><h3>Apply for a document</h3><p>Choose the document and fill in the details.</p></div>
      <div className="node"><div className="ic"><svg className="i"><use href="#chat"/></svg></div><small>Step 3</small><h3>Ask the chatbot</h3><p>Get answers anytime if you are unsure.</p></div>
      <div className="node"><div className="ic"><svg className="i"><use href="#up"/></svg></div><small>Step 4</small><h3>Submit application</h3><p>Upload the required papers and submit.</p></div>
      <div className="node"><div className="ic"><svg className="i"><use href="#clip"/></svg></div><small>Step 5</small><h3>Admin review</h3><p>The admin verifies your details and papers.</p></div>
      <div className="node dec"><div className="ic"><svg className="i"><use href="#shield"/></svg></div><small>Step 6</small><h3>Approved?</h3><p>The admin decides on your application.</p></div>
    </div>
    <div className="branch">
      <div className="br no"><svg className="i"><use href="#x"/></svg><div><b>No: Application rejected</b>You get the reason, can make changes and resubmit.</div></div>
      <div className="br yes"><svg className="i"><use href="#ok"/></svg><div><b>Yes: Verified and approved</b>The system generates your document.</div></div>
    </div>
    <div className="fork" aria-hidden="true" style={{marginTop:'22px'}}></div>
    <div className="lanes" style={{marginTop:'0'}}>
      <div className="lane"><h3><svg className="i"><use href="#pin"/></svg>Scenario 1: Collect from the college</h3>
        <ol>
          <li><div className="ic"><svg className="i"><use href="#file"/></svg></div><b>Document is prepared</b><span>The admin prepares your document.</span></li>
          <li><div className="ic"><svg className="i"><use href="#phone"/></svg></div><b>OTP and notification sent</b><span>"Your document is ready. Please visit the college."</span></li>
          <li><div className="ic"><svg className="i"><use href="#cap"/></svg></div><b>You visit the college</b><span>Bring your OTP with you.</span></li>
          <li><div className="ic"><svg className="i"><use href="#lock"/></svg></div><b>Staff verifies the OTP</b><span>The code is checked at the counter.</span></li>
          <li className="end"><div className="ic"><svg className="i"><use href="#ok"/></svg></div><b>Document handed over</b><span>Collection is saved with date and time.</span></li>
        </ol></div>
      <div className="lane on"><h3><svg className="i"><use href="#down"/></svg>Scenario 2: Online document</h3>
        <ol>
          <li><div className="ic"><svg className="i"><use href="#file"/></svg></div><b>Document is generated online</b><span>The system creates it automatically.</span></li>
          <li><div className="ic"><svg className="i"><use href="#bell"/></svg></div><b>Notification sent</b><span>"Your document is ready. View and download it from your account."</span></li>
          <li><div className="ic"><svg className="i"><use href="#user"/></svg></div><b>You log in</b><span>Open CampusDesk and view the document.</span></li>
          <li className="end"><div className="ic"><svg className="i"><use href="#down"/></svg></div><b>Download it</b><span>Save the PDF directly from the website.</span></li>
        </ol></div>
    </div>
  </div></section>

  <section id="documents"><div className="wrap">
    <div className="head"><h2>Documents you can request</h2><p>Each one shows its expected turnaround before you apply.</p></div>
    <div className="g5">
      <div className="card doc"><div className="tile"><svg className="i"><use href="#cert"/></svg></div><h3>Bonafide Certificate</h3></div>
      <div className="card doc"><div className="tile"><svg className="i"><use href="#book"/></svg></div><h3>Transcript</h3></div>
      <div className="card doc"><div className="tile"><svg className="i"><use href="#id"/></svg></div><h3>ID Card Reissue</h3></div>
      <div className="card doc"><div className="tile"><svg className="i"><use href="#rcpt"/></svg></div><h3>Fee Receipt Copy</h3></div>
      <div className="card doc"><div className="tile"><svg className="i"><use href="#ok"/></svg></div><h3>No-Dues Certificate</h3></div>
    </div>
    <div className="g2" style={{marginTop:'34px'}}>
      <div className="card way hi"><div className="tile"><svg className="i"><use href="#lock"/></svg></div><h3>Collect from the college</h3>
        <p>When your document is ready, a one-time code appears only in your account.</p>
        <ul><li>Visit the college and share the OTP.</li><li>Staff enter it to confirm your identity.</li><li>The handover is saved with date and time.</li></ul></div>
      <div className="card way"><div className="tile"><svg className="i"><use href="#down"/></svg></div><h3>Get an online copy</h3>
        <p>The system generates your document as soon as it is approved.</p>
        <ul><li>You get a notification when it is ready.</li><li>Log in, view it and download the PDF.</li><li>No trip to the college needed.</li></ul></div>
    </div>
  </div></section>

  <section id="features" className="alt"><div className="wrap">
    <div className="head"><h2>Everything students and the college office need</h2></div>
    <div className="g3">
      <div className="card"><div className="tile"><svg className="i"><use href="#act"/></svg></div><h3>Live status timeline</h3><p>Requested, Processing, Ready for Pickup and Collected, each with a time stamp.</p></div>
      <div className="card"><div className="tile"><svg className="i"><use href="#bell"/></svg></div><h3>Instant notifications</h3><p>Approvals, rejections and ready messages arrive in your account as they happen.</p></div>
      <div className="card"><div className="tile"><svg className="i"><use href="#chat"/></svg></div><h3>Built-in assistant</h3><p>Ask about required papers, timelines and the collection process at any time.</p></div>
      <div className="card"><div className="tile"><svg className="i"><use href="#cap"/></svg></div><h3>Academic profile</h3><p>Your engineering and school details are stored once and reused for every request.</p></div>
      <div className="card"><div className="tile"><svg className="i"><use href="#clip"/></svg></div><h3>Complaints</h3><p>Raise academic, infrastructure or office issues and follow them to resolution.</p></div>
      <div className="card"><div className="tile"><svg className="i"><use href="#shield"/></svg></div><h3>Proof of handover</h3><p>A document can never be marked collected without the correct OTP.</p></div>
    </div>
  </div></section>

  <section><div className="wrap">
    <div className="head"><h2>Choose your portal</h2></div>
    <div className="g2">
      <Link className="card role" to="/login"><div className="tile"><svg className="i"><use href="#cap"/></svg></div><h3>Student Login</h3><p>View your profile, apply for college documents, track requests and collect with your OTP.</p><span>Continue as Student<svg className="i"><use href="#arr"/></svg></span></Link>
      <Link className="card role" to="/login"><div className="tile"><svg className="i"><use href="#shield"/></svg></div><h3>Admin Login</h3><p>Review applications, prepare documents, verify OTPs at handover and manage complaints.</p><span>Continue as Admin<svg className="i"><use href="#arr"/></svg></span></Link>
    </div>
  </div></section>

  <section id="faq" className="alt"><div className="wrap">
    <div className="head"><h2>Frequently asked questions</h2></div>
    <div className="faq">
      <details><summary>Who can create an account?</summary><p>Students create their own account with their PRN and college details. Admin accounts are created by the college.</p></details>
      <details><summary>How long does a document take?</summary><p>Each document type shows its expected turnaround on the application page before you submit.</p></details>
      <details><summary>What is the OTP for?</summary><p>For documents collected at the college, a one-time code is shown only to you. It is entered at handover, so the document goes to the right person and the collection is recorded.</p></details>
      <details><summary>What if my request is rejected?</summary><p>You are notified with the reason. You can edit the details and resubmit without starting over.</p></details>
      <details><summary>I forgot my password. What do I do?</summary><p>Contact the college office to reset your password.</p></details>
    </div>
  </div></section>

  <section id="contact"><div className="wrap">
    <div className="head"><h2>Need help?</h2><p>The college office is happy to assist.</p></div>
    <div className="contact">
      <div className="card"><div className="tile"><svg className="i"><use href="#pin"/></svg></div><div><h3>Visit</h3><p>Student Section, Administrative Building, Sinhgad Institute, Pune</p></div></div>
      <div className="card"><div className="tile"><svg className="i"><use href="#phone"/></svg></div><div><h3>Call</h3><p><a href="tel:+912026906244">+91 20 2690 6244</a><br />Mon–Sat, 10:00 am – 4:00 pm</p></div></div>
      <div className="card"><div className="tile"><svg className="i"><use href="#mail"/></svg></div><div><h3>Email</h3><p>support@campusdesk.edu</p></div></div>
    </div>
  </div></section>

  <div className="wrap" style={{paddingBottom:'84px'}}><div className="final">
    <h2>Your next document starts here</h2>
    <p>Create your account in a few minutes and skip the queue.</p>
    <Link className="btn" to="/login?signup">Create a student account<svg className="i"><use href="#arr"/></svg></Link>
  </div></div>
<section id="verify"><div className="wrap"><div className="vbox"><div><h2>Got a CampusDesk document?</h2><p>Scan the QR on it, or enter the code printed beside it.</p></div><VerifyForm /></div></div></section></main>

<footer><div className="wrap">
  <div className="fg">
    <div>
      <div className="brand"><img className="logo" src="/logo.png" alt="" /><span><b>CampusDesk</b><small>College Document Portal</small></span></div>
      <p style={{marginTop:'16px',maxWidth:'34ch',display:'block'}}>Smart campus management and student support, in one place.</p>
    </div>
    <div><h4>Portals</h4><Link to="/login">Student Login</Link><Link to="/login">Admin Login</Link><Link to="/login?signup">Create an account</Link></div>
    <div><h4>Explore</h4><a href="#how">How it works</a><a href="#documents">Documents</a><a href="#features">Features</a><a href="#faq">FAQ</a></div>
    <div><h4>Contact</h4><p><svg className="i"><use href="#pin"/></svg>Sinhgad Institute, Pune</p><p><svg className="i"><use href="#phone"/></svg><a href="tel:+912026906244">+91 20 2690 6244</a></p><p><svg className="i"><use href="#mail"/></svg>support@campusdesk.edu</p></div>
  </div>
  <div className="copy"><span>© 2026 CampusDesk · College Document Management System</span><span>Sinhgad Institute Student Services</span></div>
</div></footer>
</>)
}

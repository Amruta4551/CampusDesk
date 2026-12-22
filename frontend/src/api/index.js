// DATA-ACCESS LAYER (mock). Replace these functions with fetch() calls; keep names and shapes. See docs/API.md
/* DATA LAYER: the only file the backend developer needs to replace.
   Every function is async and throws Error(message) on failure. Shapes: docs/API.md */
const api = (() => {
  const TYPES = {Bonafide:2,Transcript:7,'ID Card Reissue':5,'Fee Receipt Copy':1,'No-Dues':3};
  const STAGES = ['Requested','Processing','Ready for Pickup','Collected'];
  const ROLES = ['staff','hod','principal'];
  const person = (name,prn,branch,approved) => ({name,prn,branch,approved,role:'student',email:name.split(' ')[0].toLowerCase()+'@campusdesk.edu',year:'TE',div:'B',phone:'+91 90000 00000'});
  const req = (n,type,stage,prn,purpose,date,reason) => ({ref:'CD-2026-0'+n,code:'CDV-0'+n+'-'+(n*97).toString(16).toUpperCase(),type,stage,prn,purpose,date,reason,otp:stage===2?'482913':null});
  const seed = {
    users:[person('Aarav Deshmukh','72210345K','Computer Engineering',2),person('Priya Kulkarni','72210412M','Mechanical Engineering',0),person('Rohan Patil','72210288J','Civil Engineering',1),
      ...[...ROLES,'admin'].map(r=>({name:r[0].toUpperCase()+r.slice(1),role:r,email:r+'@campusdesk.edu'}))],
    requests:[req(146,'No-Dues',1,'72210345K','Semester clearance','02 Nov 2026'),req(145,'Transcript',0,'72210412M','Internship','29 Oct 2026'),req(142,'Bonafide',2,'72210345K','Scholarship','26 Oct 2026'),req(117,'No-Dues',3,'72210345K','Semester clearance','05 Oct 2026'),req(109,'ID Card Reissue',-1,'72210345K','Card lost','28 Sep 2026','Police report copy missing')],
    notes:[{prn:'72210345K',text:'Your Bonafide is ready for pickup',read:false}], session:null};
  let db; try { db = JSON.parse(localStorage.getItem('cd')) } catch {} db = db || seed;
  const save = () => { try { localStorage.setItem('cd', JSON.stringify(db)) } catch {} };
  const fail = m => { throw new Error(m) };
  const me = () => db.users.find(u => u.email === db.session);
  const need = (...roles) => { const u = me(); if (!u || (roles.length && !roles.includes(u.role))) fail('You do not have access to this action.'); return u };
  const find = ref => db.requests.find(r => r.ref === ref) || fail('Request not found.');
  const notify = (prn,text) => db.notes.unshift({prn,text,read:false});
  const wrap = fn => async (...a) => { await new Promise(r => setTimeout(r,150)); const out = await fn(...a); save(); return JSON.parse(JSON.stringify(out ?? null)) };
  const fns = {
    session: () => me(),
    // Demo only: one shared password. Real auth belongs on the server.
    login: ({email,password}) => { const u = db.users.find(x => x.email === email.trim().toLowerCase()); if (!u || password !== 'demo1234') fail('Email or password is incorrect.'); db.session = u.email; return u },
    signup: d => { const email = d.email.trim().toLowerCase(); if (db.users.some(u => u.email === email || u.prn === d.prn)) fail('An account with this email or PRN already exists.');
      const u = {name:d.name,email,prn:d.prn,branch:d.branch,year:d.year,div:d.div,phone:d.phone,role:'student',approved:0}; db.users.push(u); db.session = email; return u },
    addStaff: d => {
      need('admin');
      const name = typeof d.name === 'string' ? d.name.trim() : '';
      const employeeId = typeof d.employeeId === 'string' ? d.employeeId.trim() : '';
      const email = typeof d.email === 'string' ? d.email.trim().toLowerCase() : '';
      const role = typeof d.role === 'string' ? d.role.trim().toLowerCase() : '';
      const department = typeof d.department === 'string' ? d.department.trim() : '';
      const phone = typeof d.phone === 'string' ? d.phone.trim() : '';
      const dateOfJoining = typeof d.dateOfJoining === 'string' ? d.dateOfJoining.trim() : '';
      if (!name) fail('Full name is required.');
      if (!/^[a-z0-9]+$/i.test(employeeId)) fail('Employee ID is required and may contain only letters and numbers.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter a valid college email address.');
      if (!['staff','hod','principal'].includes(role)) fail('Choose Staff, HOD or Principal as the role.');
      if (role !== 'principal' && !department) fail('Department is required for Staff and HOD.');
      if (!/^\d{10}$/.test(phone)) fail('Mobile number must be exactly 10 digits.');
      if (dateOfJoining) {
        const joiningDate = new Date(`${dateOfJoining}T00:00:00`);
        const [year, month, day] = dateOfJoining.split('-').map(Number);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfJoining) || Number.isNaN(joiningDate.getTime()) || joiningDate.getFullYear() !== year || joiningDate.getMonth() + 1 !== month || joiningDate.getDate() !== day) fail('Enter a valid date of joining.');
        const today = new Date();
        today.setHours(0,0,0,0);
        if (joiningDate > today) fail('Date of joining cannot be in the future.');
      }
      if (db.users.some(u => u.employeeId?.toLowerCase() === employeeId.toLowerCase())) fail('This employee ID is already in use.');
      if (db.users.some(u => u.email?.toLowerCase() === email)) fail('This college email is already in use.');
      const staff = {name,employeeId,email,role,department,phone,dateOfJoining:dateOfJoining || null};
      db.users.push(staff);
      return staff;
    },
    staffList: () => { need('admin'); return db.users.filter(u => ['staff','hod','principal'].includes(u.role) && u.employeeId).map(({name,employeeId,role,department}) => ({name,employeeId,role,department})) },
    logout: () => { db.session = null },
    updatePhone: ({phone}) => { need('student').phone = phone },
    // Students get their own requests (with OTP). Office roles get all, never the OTP.
    requests: () => { const u = need(); return db.requests.filter(r => u.role !== 'student' || r.prn === u.prn).map(r => { const s = db.users.find(x => x.prn === r.prn); return {...r, otp:u.role === 'student' ? r.otp : undefined, name:s.name, branch:s.branch} }) },
    create: ({type,purpose}) => { const u = need('student'); const n = 1 + Math.max(...db.requests.map(r => +r.ref.slice(-4))); const r = req(n,type,0,u.prn,purpose,new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})); r.ref = 'CD-2026-' + String(n).padStart(4,'0'); db.requests.unshift(r) },
    advance: ref => { need('staff','admin'); const r = find(ref); if (r.stage < 0 || r.stage > 1) fail('This request cannot move forward.'); r.stage++; if (r.stage === 2) r.otp = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000); notify(r.prn, r.type + ': ' + STAGES[r.stage]) },
    reject: ({ref,reason}) => { need('staff','admin'); const r = find(ref); if (r.stage < 0 || r.stage > 2) fail('This request cannot be rejected.'); Object.assign(r,{stage:-1,reason,otp:null}); notify(r.prn, r.type + ' was rejected: ' + reason) },
    collect: ({ref,otp}) => { need('staff','admin'); const r = find(ref); if (r.stage !== 2 || r.otp !== otp) fail('That code does not match. Ask the student to check it.'); r.stage = 3; r.otp = null; notify(r.prn, r.type + ' collected') },
    students: () => { need(...ROLES,'admin'); return db.users.filter(u => u.role === 'student') },
    approve: prn => { const u = need(...ROLES,'admin'); const s = db.users.find(x => x.prn === prn); if (s.approved > 2 || (u.role !== 'admin' && ROLES[s.approved] !== u.role)) fail('It is not your turn to approve.'); notify(prn, ROLES[s.approved].toUpperCase() + ' approved your profile'); s.approved++ },
    notifications: () => db.notes.filter(n => n.prn === need().prn),
    readNotifications: () => { const u = need(); db.notes.forEach(n => { if (n.prn === u.prn) n.read = true }) },
    // Public: return only these fields.
    verify: code => { const r = db.requests.find(x => x.code === code.trim().toUpperCase() && x.stage >= 2); if (!r) return null; const s = db.users.find(u => u.prn === r.prn); return {Document:r.type,Reference:r.ref,'Issued to':s.name,PRN:s.prn,Branch:s.branch,Status:STAGES[r.stage]} },
    // TODO (backend): Replace this mock with a real endpoint, e.g. POST /auth/forgot-password.
    // The endpoint must: (1) look up the email silently, (2) if found, email a single-use
    // time-limited reset link, (3) always return 200 with a generic body — never reveal
    // whether the email exists, and (4) be rate-limited (e.g. 3 requests per hour per IP).
    // DEMO BEHAVIOUR: no email is actually sent; this mock always resolves after ~600 ms.
    requestPasswordReset: async ({ email }) => {
      await new Promise(r => setTimeout(r, 600))
      void email // suppress unused-variable warnings
      return null
    },
    ask: async ({question,history = []}) => {
      const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
      let response
      try {
        response = await fetch(`${baseUrl}/assistant`, {
          method: 'POST',
          headers: {'Content-Type':'application/json'},
          body: JSON.stringify({question,history})
        })
      } catch {
        throw new Error('Sorry, the assistant is unavailable right now. Please try again shortly.')
      }

      let result
      try {
        result = await response.json()
      } catch {
        throw new Error('Sorry, the assistant is unavailable right now. Please try again shortly.')
      }

      if (!response.ok) {
        const code = result?.error?.code
        if (code === 'RATE_LIMIT_EXCEEDED' || code === 'UPSTREAM_RATE_LIMITED') {
          throw new Error('The assistant is busy. Please wait a moment and try again.')
        }
        throw new Error('Sorry, the assistant is unavailable right now. Please try again shortly.')
      }
      if (typeof result?.answer !== 'string') {
        throw new Error('Sorry, the assistant is unavailable right now. Please try again shortly.')
      }
      return result.answer
    }
  };
  return {TYPES, STAGES, ROLES, ...Object.fromEntries(Object.entries(fns).map(([k,f]) => [k, wrap(f)]))};
})();
export default api

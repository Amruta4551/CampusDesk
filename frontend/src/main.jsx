import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './index.css'
import './landing.css'
import './app.css'
import Landing from './pages/Landing'
import Auth from './pages/Auth'
import Console from './pages/Console'
import AdminSectionPage from './pages/admin/AdminSectionPage'
import DocumentsPage from './pages/admin/DocumentsPage'
import { Certificate, Verify } from './pages/Documents'
import ResetPassword from './pages/ResetPassword'
import CreatePassword from './pages/CreatePassword'
import { Protected } from './components/ui'
import Assistant from './components/Assistant'
import { ToastProvider } from './components/Toast'

createRoot(document.getElementById('root')).render(
  <ToastProvider>
    <BrowserRouter>
      <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Auth />} />
      <Route path="/dashboard" element={<Protected roles={['student']}>{u => <Console user={u} />}</Protected>} />
      <Route path="/office" element={<Protected roles={['staff', 'hod', 'principal', 'admin']}>{u => <Console user={u} />}</Protected>} />
      <Route path="/office/departments" element={<Protected roles={['admin']}>{u => <AdminSectionPage user={u} section="departments" />}</Protected>} />
      <Route path="/office/staff" element={<Protected roles={['admin']}>{u => <AdminSectionPage user={u} section="staff" />}</Protected>} />
      <Route path="/office/students" element={<Protected roles={['admin']}>{u => <AdminSectionPage user={u} section="students" />}</Protected>} />
      <Route path="/office/documents" element={<Protected roles={['admin']}>{u => <DocumentsPage user={u} />}</Protected>} />
      <Route path="/certificate/:id" element={<Protected>{u => <Certificate user={u} />}</Protected>} />
      <Route path="/verify" element={<Verify />} />
      {/* Staff password-setup link (from invitation email) — all casings the backend may send */}
      <Route path="/createPassword" element={<CreatePassword />} />
      <Route path="/create-password" element={<CreatePassword />} />
      <Route path="/signup/staff/create-password" element={<CreatePassword />} />
      {/* Password-reset link (from forgot-password email) — both casings */}
      <Route path="/resetPassword" element={<ResetPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="*" element={<Landing />} />
      </Routes>
      <Assistant />
    </BrowserRouter>
  </ToastProvider>
)

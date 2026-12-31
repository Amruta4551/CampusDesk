import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut } from 'lucide-react'
import api from '../api'
import { Header } from './ui'

export default function OfficeHeader({ user }) {
  const go = useNavigate()
  const [profileMenu, setProfileMenu] = useState(false)
  const profileMenuRef = useRef(null)

  useEffect(() => {
    if (!profileMenu) return undefined
    const closeOutside = event => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenu(false)
      }
    }
    const closeWithEscape = event => {
      if (event.key === 'Escape') setProfileMenu(false)
    }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeWithEscape)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeWithEscape)
    }
  }, [profileMenu])

  const displayName = user?.name?.trim() || user?.email?.trim() || 'User'

  async function handleLogout() {
    setProfileMenu(false)
    try {
      await api.logout()
    } catch {
      // Redirect even if the logout request fails (e.g., network drop or 429)
    } finally {
      go('/')
    }
  }

  return (
    <Header className="office-header">
      <div className="office-profile-menu" ref={profileMenuRef}>
        <button
          className="office-profile-trigger"
          type="button"
          aria-expanded={profileMenu}
          onClick={() => setProfileMenu(open => !open)}
        >
          <span>{displayName.charAt(0).toUpperCase()}</span>
          <ChevronDown size={16} />
        </button>
        {profileMenu && (
          <div className="office-profile-dropdown">
            <b>{displayName}</b>
            <button type="button" onClick={handleLogout}>
              <LogOut size={14} /> Log out
            </button>
          </div>
        )}
      </div>
    </Header>
  )
}

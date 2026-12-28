import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import OfficeHeader from '../../components/OfficeHeader'
import SectionBanner from '../../components/SectionBanner'
import { AdminSectionContent } from '../Console'
import '../student.css'

const sectionInfo = {
  departments: { title: 'Departments', subtitle: 'Manage departments' },
  staff: { title: 'Staff members', subtitle: 'Manage staff profiles and invitations.' },
  students: { title: 'Students', subtitle: 'Manage student accounts.' },
}

export default function AdminSectionPage({ user, section }) {
  const headingRef = useRef(null)
  const [departmentCount, setDepartmentCount] = useState(null)
  const [recordCount, setRecordCount] = useState(null)
  const { title, subtitle } = sectionInfo[section]

  useEffect(() => {
    headingRef.current?.focus()
  }, [section])

  return (
    <>
      <OfficeHeader user={user} />
      <main className="office-section-page">
        <Link className="office-back-link" to="/office">← Back to dashboard</Link>
        <SectionBanner
          label="ADMINISTRATION"
          title={title}
          subtitle={subtitle}
          pill={{ label: 'Total', value: (section === 'departments' ? departmentCount : recordCount) ?? '—' }}
          headingRef={headingRef}
        />
        <div className="office-section-content">
          <AdminSectionContent
            key={section}
            initialTab={section}
            onDepartmentCount={setDepartmentCount}
            onRecordCount={setRecordCount}
          />
        </div>
      </main>
    </>
  )
}

import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'

const NAV_LINKS = {
  HR: [
    { to: '/hr/jds', label: 'Job Descriptions' },
    { to: '/hr/interviews', label: 'Interviews' },
  ],
  EMPLOYEE: [
    { to: '/employee/requests', label: 'Assignment Requests' },
    { to: '/employee/interviews', label: 'My Interviews' },
  ],
  CANDIDATE: [
    { to: '/candidate/jobs', label: 'Open Jobs' },
    { to: '/candidate/applications', label: 'My Applications' },
  ],
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  if (!user) return null

  const links = NAV_LINKS[user.role] || []

  return (
    <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <Link to="/" className="text-lg font-bold text-blue-600">InterviewEasy</Link>
        {links.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className="text-sm text-gray-600 hover:text-gray-900 font-medium"
          >
            {link.label}
          </Link>
        ))}
      </div>
      <div className="flex items-center gap-3">
        {(user.role === 'HR' || user.role === 'EMPLOYEE') && <NotificationBell />}
        <span className="text-sm text-gray-500">{user.name}</span>
        <button
          onClick={handleLogout}
          className="text-sm text-red-500 hover:text-red-700 font-medium"
        >
          Logout
        </button>
      </div>
    </nav>
  )
}

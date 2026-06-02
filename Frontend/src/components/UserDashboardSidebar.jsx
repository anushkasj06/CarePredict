import React from 'react'
import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Activity, FileText, HeartPulse, Salad, Settings, BrainCircuit, CalendarPlus } from 'lucide-react'
import Logo from './Logo'

const menuItems = [
  { label: 'Overview', icon: LayoutDashboard, path: '/user-dashboard' },
  { label: 'Book Appointment', icon: CalendarPlus, path: '/doctors' },
  { label: 'Activity', icon: Activity, path: '/activity-tracker' },
  { label: 'Health Records', icon: FileText, path: '/health-records' },
  { label: 'Health Prediction', icon: BrainCircuit, path: '/health-prediction' },
  { label: 'Diet Plan', icon: Salad, path: '/diet-plan' },
  { label: 'Settings', icon: Settings, path: '/settings' },
]

const UserDashboardSidebar = ({ user }) => {
  const initials = (user?.name || 'U')
    .split(' ')
    .map((w) => w.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return (
    <aside className='w-full md:w-64 md:min-h-screen bg-white border-b md:border-b-0 md:border-r border-gray-100 flex flex-col'>
      {/* Header */}
      <div className='p-5 border-b border-gray-100'>
        <Logo />
        <div className='mt-4 flex items-center gap-3'>
          {user?.image ? (
            <img
              className='w-10 h-10 rounded-full object-cover border-2 border-blue-100'
              src={user.image}
              alt='User avatar'
            />
          ) : (
            <div className='w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center text-white text-sm font-semibold border-2 border-blue-100'>
              {initials}
            </div>
          )}
          <div className='min-w-0'>
            <p className='text-sm font-semibold text-gray-800 truncate'>{user?.name || 'User'}</p>
            <p className='text-xs text-gray-500 truncate'>{user?.email || 'Health dashboard'}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className='flex-1 py-3 md:py-4 px-3'>
        <ul className='space-y-1'>
          {menuItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`
                }
              >
                <item.icon className='w-5 h-5 text-blue-600' />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}

export default UserDashboardSidebar

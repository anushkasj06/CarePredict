import React, { useContext } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import Logo from './Logo'
import { Home, Calendar, FileText, Users, User, LogOut } from 'lucide-react'

const menuItems = [
  { label: 'Dashboard', icon: Home, path: '/clinic-dashboard', color: 'text-blue-600' },
  { label: 'Appointments', icon: Calendar, path: '/clinic-appointments', color: 'text-green-600' },
  { label: 'Prescriptions', icon: FileText, path: '/clinic-prescriptions', color: 'text-purple-600' },
  { label: 'Patient Records', icon: Users, path: '/clinic-patients', color: 'text-orange-600' },
  { label: 'Clinic Profile', icon: User, path: '/clinic-profile', color: 'text-teal-600' },
]

const ClinicSidebar = () => {
  const { clinicData, setClinicToken, setClinicData } = useContext(AppContext)
  const navigate = useNavigate()

  const logout = () => {
    setClinicToken(false)
    setClinicData(false)
    localStorage.removeItem('ctoken')
    navigate('/')
  }

  return (
    <aside className='w-64 min-h-screen bg-white border-r border-gray-100 flex flex-col'>
      {/* Header */}
      <div className='p-5 border-b border-gray-100'>
        <Logo />
        <div className='mt-4 flex items-center gap-3'>
          <img
            className='w-10 h-10 rounded-full object-cover border-2 border-blue-100'
            src={clinicData?.image || 'https://via.placeholder.com/40'}
            alt=''
          />
          <div className='min-w-0'>
            <p className='text-sm font-semibold text-gray-800 truncate'>{clinicData?.clinicName || clinicData?.name || 'Clinic'}</p>
            <p className='text-xs text-gray-500 truncate'>{clinicData?.speciality || 'Doctor'}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className='flex-1 py-4 px-3'>
        <ul className='space-y-1'>
          {menuItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-800'
                  }`
                }
              >
                <item.icon className={`w-5 h-5 ${item.color}`} />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Logout */}
      <div className='p-3 border-t border-gray-100'>
        <button
          onClick={logout}
          className='flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors'
        >
          <LogOut className='w-5 h-5' />
          Logout
        </button>
      </div>
    </aside>
  )
}

export default ClinicSidebar

import React, { useContext } from 'react'
import { AppContext } from '../context/AppContext'
import { useNavigate } from 'react-router-dom'
import UserDashboardSidebar from '../components/UserDashboardSidebar'

const ActivityTracker = () => {
  const { token, userData } = useContext(AppContext)
  const navigate = useNavigate()

  if (!token) {
    navigate('/login')
    return null
  }

  return (
    <div className='flex flex-col md:flex-row min-h-screen bg-gray-100'>
      <div className='md:w-64 md:flex-shrink-0'>
        <UserDashboardSidebar user={userData} />
      </div>
      <div className='flex-1 flex flex-col'>
        <div className='flex-1 overflow-y-auto'>
          <div className='p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full'>
            <h1 className='text-3xl font-bold text-gray-900 mb-8'>Activity Tracker</h1>
            <div className='bg-white rounded-lg shadow-md p-8 text-center'>
              <p className='text-gray-600 text-lg'>Activity Tracker feature coming soon</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ActivityTracker

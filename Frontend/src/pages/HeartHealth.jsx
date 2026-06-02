import React, { useContext } from 'react'
import { AppContext } from '../context/AppContext'
import { useNavigate } from 'react-router-dom'
import UserDashboardSidebar from '../components/UserDashboardSidebar'

const HeartHealth = () => {
  const { token, userData } = useContext(AppContext)
  const navigate = useNavigate()

  if (!token) {
    navigate('/login')
    return null
  }

  return (
    <div className='flex h-screen bg-gray-100 overflow-hidden'>
      <UserDashboardSidebar user={userData} />
      <div className='flex-1 flex flex-col ml-64 overflow-hidden'>
        <div className='flex-1 overflow-y-auto'>
          <div className='p-5 md:p-8'>
            <h1 className='text-3xl font-bold text-gray-900 mb-8'>Heart Health</h1>
            <div className='bg-white rounded-lg shadow-md p-8 text-center'>
              <p className='text-gray-600 text-lg'>Heart Health feature coming soon</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default HeartHealth

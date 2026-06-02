import React, { useContext } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import ClinicSidebar from './ClinicSidebar'

const ClinicLayout = () => {
  const { clinicToken } = useContext(AppContext)

  if (!clinicToken) {
    return <Navigate to='/login' replace />
  }

  return (
    <div className='flex min-h-screen bg-[#f9fafb]'>
      <div className='hidden md:block fixed inset-y-0 left-0 w-64 z-30 bg-white border-r border-gray-100'>
        <ClinicSidebar />
      </div>
      <div className='flex-1 md:ml-64 w-full min-h-screen'>
        <main className='p-0 md:p-0 bg-[#f9fafb] min-h-screen'>
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default ClinicLayout

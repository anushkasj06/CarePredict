import React, { useContext, useEffect, useState } from 'react'
import { DoctorContext } from '../../context/DoctorContext'
import { assets } from '../../assets/assets'
import { AppContext } from '../../context/AppContext'
import { useNavigate } from 'react-router-dom'

const DoctorDashboard = () => {
  const { dToken, dashData, getDashData, completeAppointment, cancelAppointment, appointments, getAppointments } = useContext(DoctorContext)
  const { currency, slotDateFormat } = useContext(AppContext)
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('upcoming')

  useEffect(() => {
    if (dToken) {
      getDashData()
      getAppointments()
    }
  }, [dToken])

  const today = new Date()
  const todayStr = `${today.getDate()}_${today.getMonth() + 1}_${today.getFullYear()}`

  const upcomingAppointments = appointments.filter(a => !a.cancelled && !a.isCompleted)
  const completedAppointments = appointments.filter(a => a.isCompleted)
  const todayAppointments = appointments.filter(a => a.slotDate === todayStr && !a.cancelled)

  const filteredAppointments = activeTab === 'upcoming'
    ? upcomingAppointments
    : activeTab === 'today'
      ? todayAppointments
      : completedAppointments

  return dashData && (
    <div className='m-5 w-full max-w-6xl'>
      {/* Header */}
      <div className='mb-6'>
        <h1 className='text-2xl font-bold text-gray-800'>Clinic Dashboard</h1>
        <p className='text-sm text-gray-500 mt-1'>Overview of your clinic's activity and appointments</p>
      </div>

      {/* Stats Cards */}
      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8'>
        <div className='bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow'>
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-2xl font-bold text-gray-800'>{currency}{dashData.earnings}</p>
              <p className='text-sm text-gray-500 mt-1'>Total Earnings</p>
            </div>
            <div className='w-12 h-12 bg-green-50 rounded-lg flex items-center justify-center'>
              <img className='w-7' src={assets.earning_icon} alt="" />
            </div>
          </div>
        </div>

        <div className='bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow'>
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-2xl font-bold text-gray-800'>{dashData.appointments}</p>
              <p className='text-sm text-gray-500 mt-1'>Total Appointments</p>
            </div>
            <div className='w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center'>
              <img className='w-7' src={assets.appointments_icon} alt="" />
            </div>
          </div>
        </div>

        <div className='bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow'>
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-2xl font-bold text-gray-800'>{dashData.patients}</p>
              <p className='text-sm text-gray-500 mt-1'>Total Patients</p>
            </div>
            <div className='w-12 h-12 bg-purple-50 rounded-lg flex items-center justify-center'>
              <img className='w-7' src={assets.patients_icon} alt="" />
            </div>
          </div>
        </div>

        <div
          onClick={() => navigate('/doctor-appointments')}
          className='bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow cursor-pointer'
        >
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-2xl font-bold text-orange-600'>{upcomingAppointments.length}</p>
              <p className='text-sm text-gray-500 mt-1'>Pending Appointments</p>
            </div>
            <div className='w-12 h-12 bg-orange-50 rounded-lg flex items-center justify-center'>
              <img className='w-7' src={assets.appointment_icon} alt="" />
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className='grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8'>
        <button
          onClick={() => navigate('/doctor-appointments')}
          className='bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-blue-300 hover:shadow-sm transition-all'
        >
          <div className='flex items-center gap-3'>
            <div className='w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center'>
              <img className='w-5' src={assets.appointment_icon} alt="" />
            </div>
            <div>
              <p className='font-medium text-gray-800'>Manage Appointments</p>
              <p className='text-xs text-gray-500'>View & update appointment status</p>
            </div>
          </div>
        </button>

        <button
          onClick={() => navigate('/clinic-prescriptions')}
          className='bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-green-300 hover:shadow-sm transition-all'
        >
          <div className='flex items-center gap-3'>
            <div className='w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center'>
              <span className='text-green-600 text-lg'>📋</span>
            </div>
            <div>
              <p className='font-medium text-gray-800'>Prescriptions</p>
              <p className='text-xs text-gray-500'>Write & manage prescriptions</p>
            </div>
          </div>
        </button>

        <button
          onClick={() => navigate('/doctor-profile')}
          className='bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-purple-300 hover:shadow-sm transition-all'
        >
          <div className='flex items-center gap-3'>
            <div className='w-10 h-10 bg-purple-50 rounded-lg flex items-center justify-center'>
              <img className='w-5' src={assets.people_icon} alt="" />
            </div>
            <div>
              <p className='font-medium text-gray-800'>Clinic Profile</p>
              <p className='text-xs text-gray-500'>Update your clinic details</p>
            </div>
          </div>
        </button>
      </div>

      {/* Appointments Table */}
      <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
        <div className='flex items-center justify-between px-6 py-4 border-b'>
          <div className='flex items-center gap-2'>
            <img src={assets.list_icon} alt="" />
            <p className='font-semibold text-gray-800'>Appointments</p>
          </div>
          <div className='flex gap-1 bg-gray-100 rounded-lg p-1'>
            {['today', 'upcoming', 'completed'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize ${
                  activeTab === tab
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab} ({tab === 'today' ? todayAppointments.length : tab === 'upcoming' ? upcomingAppointments.length : completedAppointments.length})
              </button>
            ))}
          </div>
        </div>

        <div className='max-h-[400px] overflow-y-auto'>
          {filteredAppointments.length === 0 ? (
            <div className='text-center py-10 text-gray-400'>
              <p>No {activeTab} appointments</p>
            </div>
          ) : (
            filteredAppointments.map((item, index) => (
              <div className='flex items-center px-6 py-3.5 gap-4 hover:bg-gray-50 border-b last:border-b-0' key={index}>
                <img className='rounded-full w-10 h-10 object-cover' src={item.userData.image} alt="" />
                <div className='flex-1 min-w-0'>
                  <p className='text-sm font-medium text-gray-800 truncate'>{item.userData.name}</p>
                  <p className='text-xs text-gray-500'>{slotDateFormat(item.slotDate)} · {item.slotTime}</p>
                </div>
                <p className='text-sm font-medium text-gray-700'>{currency}{item.amount}</p>
                <div className='flex items-center gap-2'>
                  {item.cancelled ? (
                    <span className='text-xs font-medium text-red-400 bg-red-50 px-2 py-1 rounded'>Cancelled</span>
                  ) : item.isCompleted ? (
                    <span className='text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded'>Completed</span>
                  ) : (
                    <>
                      <button
                        onClick={() => cancelAppointment(item._id)}
                        className='text-xs px-3 py-1.5 border border-red-200 text-red-500 rounded hover:bg-red-50 transition-colors'
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => completeAppointment(item._id)}
                        className='text-xs px-3 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 transition-colors'
                      >
                        Complete
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

export default DoctorDashboard
import React, { useContext, useEffect, useState } from 'react'
import { AppContext } from '../../context/AppContext'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { Calendar, DollarSign, Users, Clock, FileText } from 'lucide-react'

const ClinicDashboard = () => {
  const { clinicToken, clinicData, backendUrl, currencySymbol } = useContext(AppContext)
  const navigate = useNavigate()

  const [dashData, setDashData] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [activeTab, setActiveTab] = useState('upcoming')

  useEffect(() => {
    if (clinicToken) {
      fetchDashData()
      fetchAppointments()
    }
  }, [clinicToken])

  const fetchDashData = async () => {
    try {
      const { data } = await axios.get(`${backendUrl}/api/doctor/dashboard`, { headers: { dtoken: clinicToken } })
      if (data.success) setDashData(data.dashData)
    } catch (error) {
      console.log(error)
    }
  }

  const fetchAppointments = async () => {
    try {
      const { data } = await axios.get(`${backendUrl}/api/doctor/appointments`, { headers: { dtoken: clinicToken } })
      if (data.success) setAppointments(data.appointments)
    } catch (error) {
      console.log(error)
    }
  }

  const completeAppointment = async (appointmentId) => {
    try {
      const { data } = await axios.post(`${backendUrl}/api/doctor/complete-appointment`, { appointmentId }, { headers: { dtoken: clinicToken } })
      if (data.success) {
        toast.success(data.message)
        fetchAppointments()
        fetchDashData()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    }
  }

  const cancelAppointment = async (appointmentId) => {
    try {
      const { data } = await axios.post(`${backendUrl}/api/doctor/cancel-appointment`, { appointmentId }, { headers: { dtoken: clinicToken } })
      if (data.success) {
        toast.success(data.message)
        fetchAppointments()
        fetchDashData()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    }
  }

  const today = new Date()
  const todayStr = `${today.getDate()}_${today.getMonth() + 1}_${today.getFullYear()}`
  const months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const formatDate = (slotDate) => {
    const d = slotDate.split('_')
    return `${d[0]} ${months[Number(d[1])]} ${d[2]}`
  }

  const upcoming = appointments.filter(a => !a.cancelled && !a.isCompleted)
  const todayAppts = appointments.filter(a => a.slotDate === todayStr && !a.cancelled)
  const completed = appointments.filter(a => a.isCompleted)

  const filtered = activeTab === 'upcoming' ? upcoming : activeTab === 'today' ? todayAppts : completed

  if (!dashData) {
    return (
      <div className='p-8 flex items-center justify-center h-full'>
        <p className='text-gray-400'>Loading dashboard...</p>
      </div>
    )
  }

  return (
    <div className='p-6 lg:p-8 max-w-6xl'>
      {/* Header */}
      <div className='mb-8'>
        <h1 className='text-2xl font-bold text-gray-900'>
          Welcome back, {clinicData?.clinicName || clinicData?.name || 'Doctor'}
        </h1>
        <p className='text-gray-500 mt-1'>Here's what's happening at your clinic today</p>
      </div>

      {/* Stats Cards */}
      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8'>
        <div className='bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow'>
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-2xl font-bold text-gray-900'>{currencySymbol}{dashData.earnings}</p>
              <p className='text-sm text-gray-500 mt-1'>Total Earnings</p>
            </div>
            <div className='w-12 h-12 bg-green-50 rounded-xl flex items-center justify-center'>
              <DollarSign className='w-6 h-6 text-green-600' />
            </div>
          </div>
        </div>

        <div className='bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow'>
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-2xl font-bold text-gray-900'>{dashData.appointments}</p>
              <p className='text-sm text-gray-500 mt-1'>Total Appointments</p>
            </div>
            <div className='w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center'>
              <Calendar className='w-6 h-6 text-blue-600' />
            </div>
          </div>
        </div>

        <div className='bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow'>
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-2xl font-bold text-gray-900'>{dashData.patients}</p>
              <p className='text-sm text-gray-500 mt-1'>Total Patients</p>
            </div>
            <div className='w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center'>
              <Users className='w-6 h-6 text-purple-600' />
            </div>
          </div>
        </div>

        <div
          onClick={() => navigate('/clinic-appointments')}
          className='bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow cursor-pointer'
        >
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-2xl font-bold text-orange-600'>{upcoming.length}</p>
              <p className='text-sm text-gray-500 mt-1'>Pending</p>
            </div>
            <div className='w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center'>
              <Clock className='w-6 h-6 text-orange-600' />
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className='grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8'>
        <button onClick={() => navigate('/clinic-appointments')} className='bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-blue-300 hover:shadow-sm transition-all'>
          <div className='flex items-center gap-3'>
            <div className='w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center'>
              <Calendar className='w-5 h-5 text-blue-600' />
            </div>
            <div>
              <p className='font-medium text-gray-800'>Manage Appointments</p>
              <p className='text-xs text-gray-500'>View & update status</p>
            </div>
          </div>
        </button>

        <button onClick={() => navigate('/clinic-prescriptions')} className='bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-green-300 hover:shadow-sm transition-all'>
          <div className='flex items-center gap-3'>
            <div className='w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center'>
              <FileText className='w-5 h-5 text-green-600' />
            </div>
            <div>
              <p className='font-medium text-gray-800'>Prescriptions</p>
              <p className='text-xs text-gray-500'>Write & manage Rx</p>
            </div>
          </div>
        </button>

        <button onClick={() => navigate('/clinic-patients')} className='bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-purple-300 hover:shadow-sm transition-all'>
          <div className='flex items-center gap-3'>
            <div className='w-10 h-10 bg-purple-50 rounded-lg flex items-center justify-center'>
              <Users className='w-5 h-5 text-purple-600' />
            </div>
            <div>
              <p className='font-medium text-gray-800'>Patient Records</p>
              <p className='text-xs text-gray-500'>View patient history</p>
            </div>
          </div>
        </button>
      </div>

      {/* Appointments Table */}
      <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
        <div className='flex items-center justify-between px-6 py-4 border-b'>
          <h2 className='font-semibold text-gray-800'>Appointments</h2>
          <div className='flex gap-1 bg-gray-100 rounded-lg p-1'>
            {['today', 'upcoming', 'completed'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize ${
                  activeTab === tab ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab} ({tab === 'today' ? todayAppts.length : tab === 'upcoming' ? upcoming.length : completed.length})
              </button>
            ))}
          </div>
        </div>

        <div className='max-h-[400px] overflow-y-auto'>
          {filtered.length === 0 ? (
            <div className='text-center py-12 text-gray-400'>
              <p>No {activeTab} appointments</p>
            </div>
          ) : (
            filtered.map((item, idx) => (
              <div key={idx} className='flex items-center px-6 py-3.5 gap-4 hover:bg-gray-50 border-b last:border-b-0'>
                <img className='rounded-full w-10 h-10 object-cover' src={item.userData.image} alt='' />
                <div className='flex-1 min-w-0'>
                  <p className='text-sm font-medium text-gray-800 truncate'>{item.userData.name}</p>
                  <p className='text-xs text-gray-500'>{formatDate(item.slotDate)} · {item.slotTime}</p>
                </div>
                <p className='text-sm font-medium text-gray-700'>{currencySymbol}{item.amount}</p>
                <div className='flex items-center gap-2'>
                  {item.cancelled ? (
                    <span className='text-xs font-medium text-red-400 bg-red-50 px-2 py-1 rounded'>Cancelled</span>
                  ) : item.isCompleted ? (
                    <span className='text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded'>Completed</span>
                  ) : (
                    <>
                      <button onClick={() => cancelAppointment(item._id)} className='text-xs px-3 py-1.5 border border-red-200 text-red-500 rounded hover:bg-red-50 transition-colors'>
                        Cancel
                      </button>
                      <button onClick={() => completeAppointment(item._id)} className='text-xs px-3 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 transition-colors'>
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

export default ClinicDashboard

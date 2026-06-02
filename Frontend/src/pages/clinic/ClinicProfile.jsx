import React, { useContext, useEffect, useState } from 'react'
import { AppContext } from '../../context/AppContext'
import axios from 'axios'
import { toast } from 'react-toastify'

const ClinicProfile = () => {
  const { clinicToken, clinicData, setClinicData, loadClinicProfileData, backendUrl, currencySymbol } = useContext(AppContext)
  const [isEdit, setIsEdit] = useState(false)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [originalImage, setOriginalImage] = useState('')
  const [calendarStatus, setCalendarStatus] = useState({ connected: false, loading: true })
  const [isSyncing, setIsSyncing] = useState(false)

  useEffect(() => {
    if (clinicToken) {
      loadClinicProfileData()
      fetchCalendarStatus()
    }
  }, [clinicToken])

  useEffect(() => {
    setOriginalImage(clinicData?.image || '')
    setImagePreview('')
    setImageFile(null)
  }, [clinicData])

  const fetchCalendarStatus = async () => {
    try {
      const { data } = await axios.get(`${backendUrl}/api/calendar/status`, {
        headers: { dtoken: clinicToken }
      })
      if (data.success) {
        setCalendarStatus({
          connected: data.connected,
          calendarId: data.calendarId,
          timeZone: data.timeZone,
          loading: false
        })
      }
    } catch (error) {
      console.error('Failed to fetch calendar status:', error)
      setCalendarStatus({ connected: false, loading: false })
    }
  }

  const connectGoogleCalendar = async () => {
    try {
      const { data } = await axios.post(
        `${backendUrl}/api/calendar/auth-url`,
        {},
        { headers: { dtoken: clinicToken } }
      )
      if (data.success) {
        // Open Google OAuth in new window
        window.open(data.authUrl, '_blank', 'width=600,height=700')
        
        // Poll for connection status
        const pollInterval = setInterval(async () => {
          await fetchCalendarStatus()
          if (calendarStatus.connected) {
            clearInterval(pollInterval)
            toast.success('Google Calendar connected successfully!')
          }
        }, 3000)
        
        // Stop polling after 2 minutes
        setTimeout(() => clearInterval(pollInterval), 120000)
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error('Failed to connect Google Calendar')
    }
  }

  const disconnectGoogleCalendar = async () => {
    if (!confirm('Are you sure you want to disconnect Google Calendar?')) return
    
    try {
      const { data } = await axios.post(
        `${backendUrl}/api/calendar/disconnect`,
        {},
        { headers: { dtoken: clinicToken } }
      )
      if (data.success) {
        toast.success('Google Calendar disconnected')
        fetchCalendarStatus()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error('Failed to disconnect calendar')
    }
  }

  const syncAppointments = async () => {
    setIsSyncing(true)
    try {
      const { data } = await axios.post(
        `${backendUrl}/api/calendar/sync`,
        {},
        { headers: { dtoken: clinicToken } }
      )
      if (data.success) {
        toast.success('Appointments synced successfully!')
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error('Failed to sync appointments')
    } finally {
      setIsSyncing(false)
    }
  }

  const handleImageChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setImageFile(file)
      setImagePreview(URL.createObjectURL(file))
    }
  }

  const resetImage = () => {
    setImageFile(null)
    setImagePreview('')
    // Revert preview to original image
  }

  const updateProfile = async () => {
    try {
      const formData = new FormData()
      formData.append('address', JSON.stringify(clinicData.address))
      formData.append('fees', clinicData.fees)
      formData.append('available', clinicData.available)
      // Only send image file if user selected a new one
      if (imageFile) {
        formData.append('image', imageFile)
      }
      const { data } = await axios.post(`${backendUrl}/api/doctor/update-profile`, formData, { headers: { dtoken: clinicToken } })
      if (data.success) {
        toast.success(data.message)
        setIsEdit(false)
        loadClinicProfileData()
        // Reset image state after successful upload
        setImageFile(null)
        setImagePreview('')
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    }
  }

  if (!clinicData) {
    return (
      <div className='p-8 flex items-center justify-center h-full'>
        <p className='text-gray-400'>Loading profile...</p>
      </div>
    )
  }

  return (
    <div className='p-6 lg:p-8 max-w-4xl'>
      <div className='mb-6'>
        <h1 className='text-2xl font-bold text-gray-900'>Clinic Profile</h1>
        <p className='text-gray-500 text-sm mt-1'>View and update your clinic details</p>
      </div>

      <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
        {/* Profile Header */}
        <div className='p-6 border-b bg-gradient-to-r from-blue-50 to-purple-50'>
          <div className='flex flex-col sm:flex-row items-start gap-5'>
            <div className='relative'>
              <img
                className='w-24 h-24 sm:w-32 sm:h-32 rounded-xl object-cover border-2 border-white shadow'
                src={imagePreview || clinicData.image}
                alt={clinicData.name}
              />
              {isEdit && (
                <>
                  <input
                    type='file'
                    accept='image/*'
                    onChange={handleImageChange}
                    className='absolute top-0 left-0 w-full h-full opacity-0 cursor-pointer'
                    title='Upload image'
                  />
                  <button
                    type='button'
                    onClick={resetImage}
                    className='absolute bottom-1 right-1 bg-white border border-gray-300 rounded-full p-1 text-xs text-gray-600 hover:bg-gray-100 shadow'
                  >
                    Reset
                  </button>
                </>
              )}
            </div>
            <div className='flex-1'>
              <h2 className='text-xl font-bold text-gray-800'>{clinicData.name}</h2>
              <div className='flex items-center gap-2 mt-1 text-gray-600'>
                <p>{clinicData.degree} — {clinicData.speciality}</p>
                <span className='py-0.5 px-2 border text-xs rounded-full bg-white'>{clinicData.experience}</span>
              </div>
              <div className='flex items-center gap-2 mt-3'>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${clinicData.available ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                  {clinicData.available ? 'Available' : 'Not Available'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Details */}
        <div className='p-6 space-y-5'>
          {/* About */}
          <div>
            <p className='text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1'>About</p>
            <p className='text-sm text-gray-700 leading-relaxed'>{clinicData.about}</p>
          </div>

          {/* Fees */}
          <div>
            <p className='text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1'>Appointment Fee</p>
            {isEdit ? (
              <input
                type='number'
                value={clinicData.fees}
                onChange={e => setClinicData(prev => ({ ...prev, fees: e.target.value }))}
                className='border border-gray-300 rounded-lg p-2.5 text-sm w-32 focus:ring-2 focus:ring-blue-500 focus:border-transparent'
              />
            ) : (
              <p className='text-sm font-medium text-gray-800'>{currencySymbol}{clinicData.fees}</p>
            )}
          </div>

          {/* Address */}
          <div>
            <p className='text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1'>Address</p>
            {isEdit ? (
              <div className='space-y-2'>
                <input
                  type='text'
                  value={clinicData.address?.line1 || ''}
                  onChange={e => setClinicData(prev => ({ ...prev, address: { ...prev.address, line1: e.target.value } }))}
                  placeholder='Address Line 1'
                  className='w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                />
                <input
                  type='text'
                  value={clinicData.address?.line2 || ''}
                  onChange={e => setClinicData(prev => ({ ...prev, address: { ...prev.address, line2: e.target.value } }))}
                  placeholder='Address Line 2'
                  className='w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                />
              </div>
            ) : (
              <p className='text-sm text-gray-700'>
                {clinicData.address?.line1}
                {clinicData.address?.line2 && <><br />{clinicData.address.line2}</>}
              </p>
            )}
          </div>

          {/* Availability Toggle (edit mode) */}
          {isEdit && (
            <div className='flex items-center gap-2'>
              <input
                type='checkbox'
                id='available'
                checked={clinicData.available}
                onChange={() => setClinicData(prev => ({ ...prev, available: !prev.available }))}
                className='w-4 h-4 rounded'
              />
              <label htmlFor='available' className='text-sm text-gray-700'>Available for appointments</label>
            </div>
          )}

          {/* Actions */}
          <div className='pt-2'>
            {isEdit ? (
              <div className='flex items-center gap-3'>
                <button
                  onClick={updateProfile}
                  className='px-6 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors'
                >
                  Save Changes
                </button>
                <button
                  onClick={() => { setIsEdit(false); loadClinicProfileData() }}
                  className='px-6 py-2.5 border border-gray-300 text-gray-600 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors'
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsEdit(true)}
                className='px-6 py-2.5 border border-blue-600 text-blue-600 text-sm font-medium rounded-lg hover:bg-blue-50 transition-colors'
              >
                Edit Profile
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Google Calendar Integration */}
      <div className='bg-white rounded-xl border border-gray-100 overflow-hidden mt-6'>
        <div className='p-6 border-b bg-gradient-to-r from-green-50 to-blue-50'>
          <h2 className='text-lg font-bold text-gray-800'>Google Calendar Integration</h2>
          <p className='text-sm text-gray-600 mt-1'>
            Sync appointments with your Google Calendar to prevent double-booking
          </p>
        </div>

        <div className='p-6'>
          {calendarStatus.loading ? (
            <div className='text-center py-4'>
              <p className='text-gray-500'>Loading calendar status...</p>
            </div>
          ) : calendarStatus.connected ? (
            <div className='space-y-4'>
              <div className='flex items-center gap-2 text-green-600'>
                <svg className='w-5 h-5' fill='currentColor' viewBox='0 0 20 20'>
                  <path fillRule='evenodd' d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z' clipRule='evenodd' />
                </svg>
                <span className='font-medium'>Google Calendar Connected</span>
              </div>

              <div className='bg-blue-50 border border-blue-200 rounded-lg p-4'>
                <p className='text-sm text-blue-800'>
                  <strong>✓ Automatic Sync:</strong> All appointments are automatically synced to your Google Calendar
                </p>
                <p className='text-sm text-blue-800 mt-2'>
                  <strong>✓ Conflict Prevention:</strong> System checks both database and calendar to prevent double-booking
                </p>
                <p className='text-sm text-blue-800 mt-2'>
                  <strong>✓ Voice Booking:</strong> VAPI voice agent bookings are synced in real-time
                </p>
              </div>

              <div className='text-sm text-gray-600 space-y-1'>
                <p><strong>Calendar ID:</strong> {calendarStatus.calendarId || 'primary'}</p>
                <p><strong>Time Zone:</strong> {calendarStatus.timeZone || 'America/New_York'}</p>
              </div>

              <div className='flex items-center gap-3 pt-2'>
                <button
                  onClick={syncAppointments}
                  disabled={isSyncing}
                  className='px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
                >
                  {isSyncing ? 'Syncing...' : 'Sync Now'}
                </button>
                <button
                  onClick={disconnectGoogleCalendar}
                  className='px-4 py-2 border border-red-300 text-red-600 text-sm font-medium rounded-lg hover:bg-red-50 transition-colors'
                >
                  Disconnect
                </button>
              </div>
            </div>
          ) : (
            <div className='space-y-4'>
              <div className='bg-yellow-50 border border-yellow-200 rounded-lg p-4'>
                <p className='text-sm text-yellow-800'>
                  <strong>⚠️ Not Connected:</strong> Connect your Google Calendar to enable automatic synchronization and prevent double-booking.
                </p>
              </div>

              <div className='text-sm text-gray-700 space-y-2'>
                <p><strong>Benefits of connecting:</strong></p>
                <ul className='list-disc list-inside space-y-1 ml-2'>
                  <li>Automatic sync of all appointments</li>
                  <li>Real-time availability checking</li>
                  <li>Prevent conflicts with voice bookings (VAPI)</li>
                  <li>Manage appointments from Google Calendar</li>
                  <li>Email reminders from Google</li>
                </ul>
              </div>

              <button
                onClick={connectGoogleCalendar}
                className='px-6 py-2.5 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2'
              >
                <svg className='w-5 h-5' fill='currentColor' viewBox='0 0 24 24'>
                  <path d='M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z' />
                  <path d='M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z' />
                  <path d='M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z' />
                  <path d='M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z' />
                </svg>
                Connect Google Calendar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ClinicProfile

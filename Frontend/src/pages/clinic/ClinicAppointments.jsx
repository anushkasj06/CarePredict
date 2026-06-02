import React, { useContext, useEffect, useState } from 'react'
import { AppContext } from '../../context/AppContext'
import axios from 'axios'
import { toast } from 'react-toastify'

const ClinicAppointments = () => {
  const { clinicToken, backendUrl, currencySymbol } = useContext(AppContext)
  const [appointments, setAppointments] = useState([])
  const [filter, setFilter] = useState('all')
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [prescriptionFile, setPrescriptionFile] = useState(null)
  const [prescriptionDescription, setPrescriptionDescription] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')
  const [existingPrescriptions, setExistingPrescriptions] = useState(new Set())

  const months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const formatDate = (slotDate) => {
    const d = slotDate.split('_')
    return `${d[0]} ${months[Number(d[1])]} ${d[2]}`
  }

  const calculateAge = (dob) => {
    if (!dob || dob === 'Not Selected') return '-'
    const today = new Date()
    const birthDate = new Date(dob)
    return today.getFullYear() - birthDate.getFullYear()
  }

  useEffect(() => {
    if (clinicToken) {
      fetchAppointments()
      fetchExistingPrescriptions()
    }
  }, [clinicToken])

  const fetchAppointments = async () => {
    try {
      const { data } = await axios.get(`${backendUrl}/api/doctor/appointments`, { headers: { dtoken: clinicToken } })
      if (data.success) setAppointments(data.appointments)
    } catch (error) {
      console.log(error)
    }
  }

  const fetchExistingPrescriptions = async () => {
    try {
      const { data } = await axios.get(`${backendUrl}/api/doctor/prescriptions`, { headers: { dtoken: clinicToken } })
      if (data.success) {
        // Create a Set of appointment IDs that already have prescriptions
        const prescriptionAppointmentIds = new Set(data.prescriptions.map(p => p.appointmentId))
        setExistingPrescriptions(prescriptionAppointmentIds)
      }
    } catch (error) {
      console.log(error)
    }
  }

  const completeAppointment = async (id) => {
    try {
      const { data } = await axios.post(`${backendUrl}/api/doctor/complete-appointment`, { appointmentId: id }, { headers: { dtoken: clinicToken } })
      if (data.success) { toast.success(data.message); fetchAppointments() }
      else toast.error(data.message)
    } catch (e) { toast.error(e.message) }
  }

  const cancelAppointment = async (id) => {
    try {
      const { data } = await axios.post(`${backendUrl}/api/doctor/cancel-appointment`, { appointmentId: id }, { headers: { dtoken: clinicToken } })
      if (data.success) { toast.success(data.message); fetchAppointments() }
      else toast.error(data.message)
    } catch (e) { toast.error(e.message) }
  }

  const openPrescriptionModal = (appointment) => {
    setSelectedAppointment(appointment)
    setPrescriptionFile(null)
    setPrescriptionDescription('')
    setFollowUpDate('')
    setShowPrescriptionModal(true)
  }

  const closePrescriptionModal = () => {
    setShowPrescriptionModal(false)
    setSelectedAppointment(null)
    setPrescriptionFile(null)
    setPrescriptionDescription('')
    setFollowUpDate('')
  }

  const submitPrescription = async () => {
    try {
      if (!prescriptionFile) {
        toast.error('Please upload a prescription file')
        return
      }

      if (!prescriptionDescription.trim()) {
        toast.error('Please enter prescription description')
        return
      }

      if (!followUpDate) {
        toast.error('Please select follow-up date')
        return
      }

      const formData = new FormData()
      formData.append('appointmentId', selectedAppointment._id)
      formData.append('file', prescriptionFile)
      formData.append('prescriptionDescription', prescriptionDescription)
      formData.append('followUpDate', followUpDate)

      const { data } = await axios.post(
        `${backendUrl}/api/doctor/create-prescription`,
        formData,
        { headers: { dtoken: clinicToken } }
      )

      if (data.success) {
        toast.success('Prescription uploaded successfully! Appointment marked as complete.')
        closePrescriptionModal()
        fetchAppointments()
        fetchExistingPrescriptions()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      console.log(error)
      toast.error(error.message)
    }
  }

  const sorted = [...appointments].reverse()
  const filtered = filter === 'all' ? sorted
    : filter === 'upcoming' ? sorted.filter(a => !a.cancelled && !a.isCompleted)
    : filter === 'completed' ? sorted.filter(a => a.isCompleted)
    : sorted.filter(a => a.cancelled)

  return (
    <div className='p-6 lg:p-8 max-w-6xl'>
      <div className='mb-6'>
        <h1 className='text-2xl font-bold text-gray-900'>All Appointments</h1>
        <p className='text-gray-500 text-sm mt-1'>Manage and track all patient appointments</p>
      </div>

      {/* Filter Tabs */}
      <div className='flex gap-1 bg-gray-100 rounded-lg p-1 w-fit mb-6'>
        {['all', 'upcoming', 'completed', 'cancelled'].map(tab => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors capitalize ${
              filter === tab ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Desktop Table */}
      <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
        <div className='hidden md:grid grid-cols-[0.4fr_2fr_1fr_0.8fr_2fr_1fr_1.5fr] gap-2 py-3 px-6 border-b bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider'>
          <p>#</p>
          <p>Patient</p>
          <p>Payment</p>
          <p>Age</p>
          <p>Date & Time</p>
          <p>Fees</p>
          <p>Action</p>
        </div>

        <div className='max-h-[70vh] overflow-y-auto'>
          {filtered.length === 0 ? (
            <div className='text-center py-12 text-gray-400'>No appointments found</div>
          ) : (
            filtered.map((item, idx) => (
              <div key={idx} className='flex flex-wrap justify-between md:grid grid-cols-[0.4fr_2fr_1fr_0.8fr_2fr_1fr_1.5fr] gap-2 items-center text-gray-600 py-3.5 px-6 border-b hover:bg-gray-50 text-sm'>
                <p className='hidden md:block text-gray-400'>{idx + 1}</p>
                <div className='flex items-center gap-2'>
                  <img className='w-8 h-8 rounded-full object-cover' src={item.userData.image} alt='' />
                  <p className='font-medium text-gray-800'>{item.userData.name}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full w-fit ${item.payment ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-600'}`}>
                  {item.payment ? 'Online' : 'Cash'}
                </span>
                <p className='hidden md:block'>{calculateAge(item.userData.dob)}</p>
                <p>{formatDate(item.slotDate)}, {item.slotTime}</p>
                <p className='font-medium'>{currencySymbol}{item.amount}</p>
                <div className='flex items-center gap-2 flex-wrap'>
                  {item.cancelled ? (
                    <span className='text-xs font-medium text-red-400 bg-red-50 px-2 py-1 rounded'>Cancelled</span>
                  ) : item.isCompleted ? (
                    <>
                      {existingPrescriptions.has(item._id) ? (
                        <span className='text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded flex items-center gap-1'>
                          <svg className='w-3 h-3' fill='currentColor' viewBox='0 0 20 20'>
                            <path fillRule='evenodd' d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z' clipRule='evenodd' />
                          </svg>
                          Prescription Given
                        </span>
                      ) : null}
                      <span className='text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded'>Completed</span>
                    </>
                  ) : (
                    <>
                      {!existingPrescriptions.has(item._id) && (
                        <button 
                          onClick={() => openPrescriptionModal(item)} 
                          className='text-xs px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors'
                        >
                          Prescription
                        </button>
                      )}
                      {existingPrescriptions.has(item._id) && (
                        <span className='text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded flex items-center gap-1'>
                          <svg className='w-3 h-3' fill='currentColor' viewBox='0 0 20 20'>
                            <path fillRule='evenodd' d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z' clipRule='evenodd' />
                          </svg>
                          Prescription Given
                        </span>
                      )}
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

      {/* Prescription Upload Modal */}
      {showPrescriptionModal && (
        <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4'>
          <div className='bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto'>
            <div className='p-6 border-b'>
              <h2 className='text-xl font-bold text-gray-900'>Upload Prescription</h2>
              <p className='text-sm text-gray-500 mt-1'>
                Patient: {selectedAppointment?.userData?.name}
              </p>
              <p className='text-xs text-gray-400'>
                Date: {formatDate(selectedAppointment?.slotDate)} | Time: {selectedAppointment?.slotTime}
              </p>
            </div>

            <div className='p-6 space-y-4'>
              {/* Prescription Description */}
              <div>
                <label className='block text-sm font-medium text-gray-700 mb-2'>
                  Prescription Description *
                </label>
                <textarea
                  value={prescriptionDescription}
                  onChange={(e) => setPrescriptionDescription(e.target.value)}
                  placeholder='e.g., Paracetamol 650mg twice daily after meals for 5 days'
                  className='w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                  rows='3'
                />
                <p className='text-xs text-gray-500 mt-1'>
                  Enter the complete prescription details (medicines, dosage, frequency, duration)
                </p>
              </div>

              {/* Follow-up Date */}
              <div>
                <label className='block text-sm font-medium text-gray-700 mb-2'>
                  Follow-up Date *
                </label>
                <input
                  type='date'
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  className='w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                />
              </div>

              {/* File Upload */}
              <div>
                <label className='block text-sm font-medium text-gray-700 mb-3'>
                  Upload Prescription File (PDF/Image) *
                </label>
                <div className='border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors'>
                  <input
                    type='file'
                    accept='.pdf,.jpg,.jpeg,.png'
                    onChange={(e) => setPrescriptionFile(e.target.files[0])}
                    className='hidden'
                    id='prescription-upload'
                  />
                  <label htmlFor='prescription-upload' className='cursor-pointer'>
                    <div className='text-gray-400 mb-2'>
                      <svg className='mx-auto h-12 w-12' stroke='currentColor' fill='none' viewBox='0 0 48 48'>
                        <path d='M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
                      </svg>
                    </div>
                    <p className='text-sm text-gray-600'>
                      {prescriptionFile ? prescriptionFile.name : 'Click to upload or drag and drop'}
                    </p>
                    <p className='text-xs text-gray-400 mt-1'>PDF, JPG, PNG (Max 10MB)</p>
                  </label>
                </div>
                {prescriptionFile && (
                  <div className='mt-3 p-3 bg-blue-50 rounded-lg flex items-center justify-between'>
                    <div className='flex items-center gap-2'>
                      <svg className='w-5 h-5 text-blue-600' fill='currentColor' viewBox='0 0 20 20'>
                        <path fillRule='evenodd' d='M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z' clipRule='evenodd' />
                      </svg>
                      <span className='text-sm text-gray-700'>{prescriptionFile.name}</span>
                    </div>
                    <button onClick={() => setPrescriptionFile(null)} className='text-red-500 hover:text-red-700'>
                      <svg className='w-5 h-5' fill='currentColor' viewBox='0 0 20 20'>
                        <path fillRule='evenodd' d='M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z' clipRule='evenodd' />
                      </svg>
                    </button>
                  </div>
                )}
                <p className='text-xs text-gray-500 mt-3'>
                  📦 File will be stored on IPFS (decentralized storage)
                </p>
              </div>

              <div className='bg-yellow-50 border border-yellow-200 rounded-lg p-3'>
                <p className='text-xs text-yellow-800'>
                  ⚠️ After uploading, this appointment will be automatically marked as <strong>Completed</strong>
                </p>
              </div>
            </div>

            <div className='p-6 border-t flex justify-end gap-3'>
              <button onClick={closePrescriptionModal} className='px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50'>
                Cancel
              </button>
              <button onClick={submitPrescription} className='px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700'>
                Upload Prescription
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ClinicAppointments

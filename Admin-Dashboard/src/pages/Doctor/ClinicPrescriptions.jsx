import React, { useContext, useEffect, useState } from 'react'
import { DoctorContext } from '../../context/DoctorContext'
import { AppContext } from '../../context/AppContext'
import axios from 'axios'
import { toast } from 'react-toastify'

const ClinicPrescriptions = () => {
  const { dToken, appointments, getAppointments, backendUrl } = useContext(DoctorContext)
  const { slotDateFormat, currency } = useContext(AppContext)

  const [prescriptions, setPrescriptions] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [loading, setLoading] = useState(false)
  const [activeView, setActiveView] = useState('write') // write | history
  const [prescriptionFile, setPrescriptionFile] = useState(null)

  const [formData, setFormData] = useState({
    diagnosis: '',
    instructions: '',
    followUpDate: '',
    medications: [{ name: '', dosage: '', frequency: '', duration: '', notes: '' }]
  })

  useEffect(() => {
    if (dToken) {
      getAppointments()
      fetchPrescriptions()
    }
  }, [dToken])

  const fetchPrescriptions = async () => {
    try {
      const { data } = await axios.get(`${backendUrl}/api/doctor/prescriptions`, { headers: { dToken } })
      if (data.success) {
        setPrescriptions(data.prescriptions)
      }
    } catch (error) {
      console.log(error)
    }
  }

  const completedWithoutRx = appointments.filter(a => {
    if (!a.isCompleted || a.cancelled) return false
    return !prescriptions.some(p => p.appointmentId === a._id)
  })

  const addMedication = () => {
    setFormData(prev => ({
      ...prev,
      medications: [...prev.medications, { name: '', dosage: '', frequency: '', duration: '', notes: '' }]
    }))
  }

  const removeMedication = (index) => {
    if (formData.medications.length === 1) return
    setFormData(prev => ({
      ...prev,
      medications: prev.medications.filter((_, i) => i !== index)
    }))
  }

  const updateMedication = (index, field, value) => {
    setFormData(prev => {
      const updated = [...prev.medications]
      updated[index] = { ...updated[index], [field]: value }
      return { ...prev, medications: updated }
    })
  }

  const openPrescriptionForm = (appointment) => {
    setSelectedAppointment(appointment)
    setFormData({
      diagnosis: '',
      instructions: '',
      followUpDate: '',
      medications: [{ name: '', dosage: '', frequency: '', duration: '', notes: '' }]
    })
    setPrescriptionFile(null)
    setShowForm(true)
  }

  const submitPrescription = async (e) => {
    e.preventDefault()

    if (!formData.diagnosis.trim()) {
      toast.error('Diagnosis is required')
      return
    }
    if (!formData.medications[0].name.trim()) {
      toast.error('At least one medication is required')
      return
    }

    setLoading(true)
    try {
      const payload = new FormData()
      payload.append('appointmentId', selectedAppointment._id)
      payload.append('diagnosis', formData.diagnosis)
      payload.append('medications', JSON.stringify(formData.medications))
      payload.append('instructions', formData.instructions)
      payload.append('followUpDate', formData.followUpDate)
      if (prescriptionFile) {
        payload.append('file', prescriptionFile)
      }

      const { data } = await axios.post(`${backendUrl}/api/doctor/create-prescription`, payload, {
        headers: { dToken, 'Content-Type': 'multipart/form-data' }
      })

      if (data.success) {
        toast.success(data.message)
        setShowForm(false)
        setSelectedAppointment(null)
        fetchPrescriptions()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className='m-5 w-full max-w-6xl'>
      <div className='mb-6'>
        <h1 className='text-2xl font-bold text-gray-800'>Prescriptions</h1>
        <p className='text-sm text-gray-500 mt-1'>Write prescriptions for completed appointments and view history</p>
      </div>

      {/* Tab Switcher */}
      <div className='flex gap-1 bg-gray-100 rounded-lg p-1 w-fit mb-6'>
        <button
          onClick={() => setActiveView('write')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeView === 'write' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}
        >
          Write Prescription ({completedWithoutRx.length})
        </button>
        <button
          onClick={() => setActiveView('history')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeView === 'history' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}
        >
          Prescription History ({prescriptions.length})
        </button>
      </div>

      {/* Write Tab: Completed appointments needing prescription */}
      {activeView === 'write' && !showForm && (
        <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
          <div className='px-6 py-4 border-b'>
            <p className='font-semibold text-gray-800'>Completed Appointments — Awaiting Prescription</p>
          </div>
          {completedWithoutRx.length === 0 ? (
            <div className='text-center py-12 text-gray-400'>
              <span className='text-4xl block mb-2'>📋</span>
              <p>All completed appointments have prescriptions</p>
            </div>
          ) : (
            completedWithoutRx.map((item, i) => (
              <div key={i} className='flex items-center px-6 py-4 gap-4 border-b last:border-b-0 hover:bg-gray-50'>
                <img className='w-10 h-10 rounded-full object-cover' src={item.userData.image} alt="" />
                <div className='flex-1 min-w-0'>
                  <p className='text-sm font-medium text-gray-800'>{item.userData.name}</p>
                  <p className='text-xs text-gray-500'>{slotDateFormat(item.slotDate)} · {item.slotTime}</p>
                </div>
                <p className='text-sm text-gray-600'>{currency}{item.amount}</p>
                <button
                  onClick={() => openPrescriptionForm(item)}
                  className='px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors'
                >
                  Write Prescription
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Prescription Form */}
      {showForm && selectedAppointment && (
        <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
          <div className='px-6 py-4 border-b flex items-center justify-between'>
            <div>
              <p className='font-semibold text-gray-800'>New Prescription</p>
              <p className='text-sm text-gray-500'>
                Patient: {selectedAppointment.userData.name} · {slotDateFormat(selectedAppointment.slotDate)}
              </p>
            </div>
            <button onClick={() => setShowForm(false)} className='text-gray-400 hover:text-gray-600 text-xl'>✕</button>
          </div>

          <form onSubmit={submitPrescription} className='p-6 space-y-6'>
            {/* Diagnosis */}
            <div>
              <label className='block text-sm font-medium text-gray-700 mb-1'>Diagnosis *</label>
              <textarea
                value={formData.diagnosis}
                onChange={e => setFormData(prev => ({ ...prev, diagnosis: e.target.value }))}
                rows={2}
                className='w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                placeholder='Enter diagnosis...'
                required
              />
            </div>

            {/* Medications */}
            <div>
              <div className='flex items-center justify-between mb-3'>
                <label className='text-sm font-medium text-gray-700'>Medications *</label>
                <button type='button' onClick={addMedication} className='text-xs text-blue-600 hover:text-blue-700 font-medium'>
                  + Add Medication
                </button>
              </div>
              <div className='space-y-3'>
                {formData.medications.map((med, index) => (
                  <div key={index} className='bg-gray-50 rounded-lg p-4 border border-gray-100'>
                    <div className='flex items-center justify-between mb-3'>
                      <span className='text-xs font-medium text-gray-500'>Medication {index + 1}</span>
                      {formData.medications.length > 1 && (
                        <button type='button' onClick={() => removeMedication(index)} className='text-xs text-red-500 hover:text-red-600'>
                          Remove
                        </button>
                      )}
                    </div>
                    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'>
                      <input
                        type='text'
                        placeholder='Medicine name *'
                        value={med.name}
                        onChange={e => updateMedication(index, 'name', e.target.value)}
                        className='border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                        required
                      />
                      <input
                        type='text'
                        placeholder='Dosage (e.g. 500mg)'
                        value={med.dosage}
                        onChange={e => updateMedication(index, 'dosage', e.target.value)}
                        className='border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                        required
                      />
                      <select
                        value={med.frequency}
                        onChange={e => updateMedication(index, 'frequency', e.target.value)}
                        className='border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                        required
                      >
                        <option value=''>Frequency *</option>
                        <option value='Once daily'>Once daily</option>
                        <option value='Twice daily'>Twice daily</option>
                        <option value='Three times daily'>Three times daily</option>
                        <option value='Before meals'>Before meals</option>
                        <option value='After meals'>After meals</option>
                        <option value='At bedtime'>At bedtime</option>
                        <option value='As needed'>As needed</option>
                      </select>
                      <input
                        type='text'
                        placeholder='Duration (e.g. 7 days)'
                        value={med.duration}
                        onChange={e => updateMedication(index, 'duration', e.target.value)}
                        className='border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                        required
                      />
                    </div>
                    <input
                      type='text'
                      placeholder='Additional notes for this medication (optional)'
                      value={med.notes}
                      onChange={e => updateMedication(index, 'notes', e.target.value)}
                      className='mt-3 w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Instructions */}
            <div>
              <label className='block text-sm font-medium text-gray-700 mb-1'>Special Instructions</label>
              <textarea
                value={formData.instructions}
                onChange={e => setFormData(prev => ({ ...prev, instructions: e.target.value }))}
                rows={2}
                className='w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                placeholder='Diet restrictions, rest, exercises, etc.'
              />
            </div>

            {/* Follow-up and File */}
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
              <div>
                <label className='block text-sm font-medium text-gray-700 mb-1'>Follow-up Date</label>
                <input
                  type='date'
                  value={formData.followUpDate}
                  onChange={e => setFormData(prev => ({ ...prev, followUpDate: e.target.value }))}
                  className='w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                />
              </div>
              <div>
                <label className='block text-sm font-medium text-gray-700 mb-1'>Upload Prescription File (optional)</label>
                <input
                  type='file'
                  accept='.pdf,.jpg,.jpeg,.png'
                  onChange={e => setPrescriptionFile(e.target.files[0])}
                  className='w-full border border-gray-300 rounded-lg p-2 text-sm file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:text-sm file:bg-blue-50 file:text-blue-600'
                />
              </div>
            </div>

            {/* Submit */}
            <div className='flex items-center gap-3 pt-2'>
              <button
                type='submit'
                disabled={loading}
                className='px-6 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors'
              >
                {loading ? 'Saving...' : 'Save Prescription'}
              </button>
              <button
                type='button'
                onClick={() => setShowForm(false)}
                className='px-6 py-2.5 border border-gray-300 text-gray-600 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors'
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History Tab */}
      {activeView === 'history' && (
        <div className='space-y-4'>
          {prescriptions.length === 0 ? (
            <div className='bg-white rounded-xl border border-gray-100 text-center py-12 text-gray-400'>
              <span className='text-4xl block mb-2'>📄</span>
              <p>No prescriptions issued yet</p>
            </div>
          ) : (
            prescriptions.map((rx, index) => (
              <div key={index} className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
                <div className='px-6 py-4 border-b flex items-center justify-between'>
                  <div className='flex items-center gap-3'>
                    <img className='w-9 h-9 rounded-full object-cover' src={rx.patientData?.image} alt="" />
                    <div>
                      <p className='text-sm font-medium text-gray-800'>{rx.patientData?.name}</p>
                      <p className='text-xs text-gray-500'>
                        {new Date(rx.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  </div>
                  {rx.fileUrl && (
                    <a
                      href={rx.fileUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1'
                    >
                      📎 View File
                    </a>
                  )}
                </div>
                <div className='px-6 py-4 space-y-3'>
                  <div>
                    <p className='text-xs font-medium text-gray-500 uppercase'>Diagnosis</p>
                    <p className='text-sm text-gray-800 mt-0.5'>{rx.diagnosis}</p>
                  </div>
                  <div>
                    <p className='text-xs font-medium text-gray-500 uppercase mb-2'>Medications</p>
                    <div className='space-y-2'>
                      {rx.medications.map((med, mi) => (
                        <div key={mi} className='bg-gray-50 rounded-lg px-4 py-2.5 text-sm flex items-center justify-between'>
                          <div>
                            <span className='font-medium text-gray-800'>{med.name}</span>
                            <span className='text-gray-500'> — {med.dosage}</span>
                          </div>
                          <div className='text-xs text-gray-500'>
                            {med.frequency} · {med.duration}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  {rx.instructions && (
                    <div>
                      <p className='text-xs font-medium text-gray-500 uppercase'>Instructions</p>
                      <p className='text-sm text-gray-700 mt-0.5'>{rx.instructions}</p>
                    </div>
                  )}
                  {rx.followUpDate && (
                    <div>
                      <p className='text-xs font-medium text-gray-500 uppercase'>Follow-up</p>
                      <p className='text-sm text-gray-700 mt-0.5'>{rx.followUpDate}</p>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export default ClinicPrescriptions

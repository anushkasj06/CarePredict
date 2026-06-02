import React, { useContext, useEffect, useState } from 'react'
import { AppContext } from '../../context/AppContext'
import axios from 'axios'
import { toast } from 'react-toastify'

const ClinicPrescriptions = () => {
  const { clinicToken, backendUrl, currencySymbol } = useContext(AppContext)

  const [appointments, setAppointments] = useState([])
  const [prescriptions, setPrescriptions] = useState([])
  const [activeView, setActiveView] = useState('shared')
  const [loading, setLoading] = useState(false)
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')

  const openPreviewModal = (url) => {
    setPreviewUrl(url)
    setShowPreviewModal(true)
  }

  const closePreviewModal = () => {
    setShowPreviewModal(false)
    setPreviewUrl('')
  }

  const [formData, setFormData] = useState({
    diagnosis: '',
    instructions: '',
    followUpDate: '',
    medications: [{ name: '', dosage: '', frequency: '', duration: '', notes: '' }]
  })

  const months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  useEffect(() => {
    if (clinicToken) {
      fetchPrescriptions()
    }
  }, [clinicToken])
  const formatDate = (slotDate) => {
    const d = slotDate.split('_')
    return `${d[0]} ${months[Number(d[1])]} ${d[2]}`
  }

  useEffect(() => {
    if (clinicToken) {
      fetchAppointments()
      fetchPrescriptions()
    }
  }, [clinicToken])

  const fetchAppointments = async () => {
    try {
      const { data } = await axios.get(`${backendUrl}/api/doctor/appointments`, { headers: { dtoken: clinicToken } })
      if (data.success) setAppointments(data.appointments)
    } catch (error) { console.log(error) }
  }

  const fetchPrescriptions = async () => {
    try {
      const { data } = await axios.get(`${backendUrl}/api/doctor/prescriptions`, { headers: { dtoken: clinicToken } })
      if (data.success) setPrescriptions(data.prescriptions)
    } catch (error) { console.log(error) }
  }

  return (
    <div className='p-6 lg:p-8 max-w-6xl'>
      <div className='mb-6'>
        <h1 className='text-2xl font-bold text-gray-900'>Prescriptions</h1>
        <p className='text-gray-500 text-sm mt-1'>View prescriptions shared with you by patients</p>
      </div>

      {/* Tabs */}
      <div className='flex gap-1 bg-gray-100 rounded-lg p-1 w-fit mb-6'>
        <button onClick={() => setActiveView('shared')} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeView === 'shared' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}>
          Shared With Me ({prescriptions.length})
        </button>
        <button onClick={() => setActiveView('history')} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeView === 'history' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}>
          My Prescriptions ({prescriptions.length})
        </button>
      </div>

      {/* Shared Prescriptions Tab */}
      {activeView === 'shared' && (
        <div className='space-y-4'>
          {prescriptions.length === 0 ? (
            <div className='bg-white rounded-xl border border-gray-100 text-center py-12 text-gray-400'>
              <span className='text-4xl block mb-2'>📄</span>
              <p>No prescriptions shared with you yet</p>
              <p className='text-xs mt-2'>Patients can share their prescriptions with you using your wallet address</p>
            </div>
          ) : (
            prescriptions.map((rx, i) => (
              <div key={i} className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
                <div className='px-6 py-4 border-b flex items-center justify-between bg-blue-50'>
                  <div className='flex items-center gap-3'>
                    <img className='w-10 h-10 rounded-full object-cover border-2 border-white' src={rx.patientData?.image} alt='' />
                    <div>
                      <p className='text-sm font-semibold text-gray-800'>{rx.patientData?.name}</p>
                      <p className='text-xs text-gray-500'>Shared on {new Date(rx.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    </div>
                  </div>
                  <div className='flex items-center gap-3'>
                    {rx.pinataUrl && (
                      <button onClick={() => openPreviewModal(rx.pinataUrl)} className='px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 flex items-center gap-2'>
                        <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                          <path d='M10 12a2 2 0 100-4 2 2 0 000 4z' />
                          <path fillRule='evenodd' d='M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z' clipRule='evenodd' />
                        </svg>
                        View File
                      </button>
                    )}
                    {rx.blockchainRecorded && (
                      <span className='text-xs text-green-600 flex items-center gap-1 bg-green-50 px-2 py-1 rounded'>
                        <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                          <path fillRule='evenodd' d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z' clipRule='evenodd' />
                        </svg>
                        Blockchain
                      </span>
                    )}
                  </div>
                </div>
                <div className='px-6 py-4'>
                  {/* Prescription Details */}
                  {rx.diagnosis && (
                    <div className='mb-4 p-4 bg-white border border-gray-200 rounded-lg'>
                      <p className='text-xs font-semibold text-gray-500 uppercase mb-1'>Prescription Details</p>
                      <p className='text-sm text-gray-800'>{rx.diagnosis}</p>
                    </div>
                  )}
                  {rx.followUpDate && (
                    <div className='mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2'>
                      <svg className='w-5 h-5 text-amber-600' fill='currentColor' viewBox='0 0 20 20'>
                        <path fillRule='evenodd' d='M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z' clipRule='evenodd' />
                      </svg>
                      <div>
                        <p className='text-xs font-medium text-amber-800'>Follow-up Date</p>
                        <p className='text-sm font-semibold text-amber-900'>{new Date(rx.followUpDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                      </div>
                    </div>
                  )}
                  <div className='flex items-center gap-2 text-xs text-gray-500 mb-3'>
                    <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                      <path fillRule='evenodd' d='M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z' clipRule='evenodd' />
                    </svg>
                    <span>Stored on IPFS (Decentralized Storage)</span>
                  </div>
                  <div className='text-xs text-gray-400 font-mono bg-gray-50 p-2 rounded'>
                    IPFS Hash: {rx.ipfsHash}
                  </div>
                  <div className='mt-3 pt-3 border-t'>
                    <p className='text-xs text-gray-500'>
                      Originally prescribed by: Dr. {rx.doctorData?.name || 'Unknown'}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* History Tab */}
      {activeView === 'history' && (
        <div className='space-y-4'>
          {prescriptions.length === 0 ? (
            <div className='bg-white rounded-xl border border-gray-100 text-center py-12 text-gray-400'>
              <span className='text-4xl block mb-2'>📄</span>
              <p>No prescriptions shared with you yet</p>
              <p className='text-xs mt-2'>Patients can share their prescriptions with you using your wallet address</p>
            </div>
          ) : (
            prescriptions.map((rx, i) => (
              <div key={i} className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
                <div className='px-6 py-4 border-b flex items-center justify-between'>
                  <div className='flex items-center gap-3'>
                    <img className='w-9 h-9 rounded-full object-cover' src={rx.patientData?.image} alt='' />
                    <div>
                      <p className='text-sm font-medium text-gray-800'>{rx.patientData?.name}</p>
                      <p className='text-xs text-gray-500'>{new Date(rx.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    </div>
                  </div>
                  <div className='flex items-center gap-3'>
                    {rx.pinataUrl && (
                      <a href={rx.pinataUrl} target='_blank' rel='noopener noreferrer' className='text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1'>
                        <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                          <path d='M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z' />
                          <path d='M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z' />
                        </svg>
                        View on IPFS
                      </a>
                    )}
                    {rx.blockchainRecorded && (
                      <span className='text-xs text-green-600 flex items-center gap-1'>
                        <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                          <path fillRule='evenodd' d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z' clipRule='evenodd' />
                        </svg>
                        Blockchain
                      </span>
                    )}
                    {rx.fileUrl && (
                      <a href={rx.fileUrl} target='_blank' rel='noopener noreferrer' className='text-xs text-blue-600 hover:text-blue-700 font-medium'>
                        📎 File
                      </a>
                    )}
                  </div>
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
                          <div className='text-xs text-gray-500'>{med.frequency} · {med.duration}</div>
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
                  <div className='pt-2 border-t'>
                    <p className='text-xs text-gray-500'>
                      Prescribed by: Dr. {rx.doctorData?.name || 'Unknown'}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Prescription Preview Modal */}
      {showPreviewModal && (
        <div className='fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-4'>
          <div className='bg-white rounded-lg w-full max-w-5xl h-[90vh] flex flex-col'>
            <div className='p-4 border-b flex justify-between items-center'>
              <h2 className='text-lg font-bold text-gray-900'>Prescription Preview</h2>
              <div className='flex items-center gap-2'>
                <a
                  href={previewUrl}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2'
                >
                  <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                    <path d='M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z' />
                    <path d='M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z' />
                  </svg>
                  Open in New Tab
                </a>
                <button
                  onClick={closePreviewModal}
                  className='text-gray-400 hover:text-gray-600 p-2'
                >
                  <svg className='w-6 h-6' fill='currentColor' viewBox='0 0 20 20'>
                    <path fillRule='evenodd' d='M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z' clipRule='evenodd' />
                  </svg>
                </button>
              </div>
            </div>
            <div className='flex-1 overflow-hidden bg-gray-100'>
              {previewUrl.toLowerCase().endsWith('.pdf') || previewUrl.includes('pdf') ? (
                <iframe
                  src={`https://docs.google.com/viewer?url=${encodeURIComponent(previewUrl)}&embedded=true`}
                  className='w-full h-full border-0'
                  title='Prescription Preview'
                />
              ) : (
                <div className='w-full h-full flex items-center justify-center'>
                  <img src={previewUrl} alt='Prescription' className='max-w-full max-h-full object-contain' />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ClinicPrescriptions

import React, { useContext, useState, useEffect } from 'react'
import { AppContext } from '../context/AppContext'
import { useNavigate } from 'react-router-dom'
import UserDashboardSidebar from '../components/UserDashboardSidebar'
import axios from 'axios'
import { toast } from 'react-toastify'

const HealthRecords = () => {
  const { token, userData, backendUrl } = useContext(AppContext)
  const navigate = useNavigate()
  const [prescriptions, setPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAccessModal, setShowAccessModal] = useState(false)
  const [selectedPrescription, setSelectedPrescription] = useState(null)
  const [doctorWalletAddress, setDoctorWalletAddress] = useState('')
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(() => {
    if (token) {
      fetchPrescriptions()
    }
  }, [token])

  const fetchPrescriptions = async () => {
    try {
      setLoading(true)
      const { data } = await axios.get(`${backendUrl}/api/user/prescriptions`, {
        headers: { utoken: token }
      })
      if (data.success) {
        setPrescriptions(data.prescriptions)
      }
    } catch (error) {
      console.log(error)
      toast.error('Failed to load prescriptions')
    } finally {
      setLoading(false)
    }
  }

  const openAccessModal = (prescription) => {
    setSelectedPrescription(prescription)
    setShowAccessModal(true)
    setDoctorWalletAddress('')
  }

  const closeAccessModal = () => {
    setShowAccessModal(false)
    setSelectedPrescription(null)
    setDoctorWalletAddress('')
  }

  const openPreviewModal = (url) => {
    setPreviewUrl(url)
    setShowPreviewModal(true)
  }

  const closePreviewModal = () => {
    setShowPreviewModal(false)
    setPreviewUrl('')
  }

  const grantAccess = async () => {
    try {
      if (!doctorWalletAddress) {
        toast.error('Please enter doctor wallet address')
        return
      }

      const { data } = await axios.post(
        `${backendUrl}/api/user/prescription/grant-access`,
        {
          prescriptionId: selectedPrescription._id,
          doctorWalletAddress
        },
        { headers: { utoken: token } }
      )

      if (data.success) {
        toast.success('Access granted successfully')
        closeAccessModal()
        fetchPrescriptions()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      console.log(error)
      toast.error(error.message)
    }
  }

  const revokeAccess = async (prescriptionId, doctorWalletAddress) => {
    try {
      const { data } = await axios.post(
        `${backendUrl}/api/user/prescription/revoke-access`,
        {
          prescriptionId,
          doctorWalletAddress
        },
        { headers: { utoken: token } }
      )

      if (data.success) {
        toast.success('Access revoked successfully')
        fetchPrescriptions()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      console.log(error)
      toast.error(error.message)
    }
  }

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
            <div className='mb-8'>
              <h1 className='text-3xl font-bold text-gray-900'>Health Records</h1>
              <p className='text-gray-600 mt-2'>View and manage your medical prescriptions</p>
            </div>

            {loading ? (
              <div className='bg-white rounded-lg shadow-md p-8 text-center'>
                <p className='text-gray-600'>Loading prescriptions...</p>
              </div>
            ) : prescriptions.length === 0 ? (
              <div className='bg-white rounded-lg shadow-md p-8 text-center'>
                <span className='text-6xl block mb-4'>📋</span>
                <p className='text-gray-600 text-lg'>No prescriptions yet</p>
                <p className='text-gray-400 text-sm mt-2'>Your prescriptions will appear here after doctor consultations</p>
              </div>
            ) : (
              <div className='space-y-6'>
                {prescriptions.map((prescription) => (
                  <div key={prescription._id} className='bg-white rounded-lg shadow-md overflow-hidden'>
                    <div className='p-6 border-b bg-gradient-to-r from-blue-50 to-indigo-50'>
                      <div className='flex justify-between items-start'>
                        <div className='flex-1'>
                          <h3 className='text-xl font-bold text-gray-900 flex items-center gap-2'>
                            <svg className='w-6 h-6 text-blue-600' fill='currentColor' viewBox='0 0 20 20'>
                              <path fillRule='evenodd' d='M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z' clipRule='evenodd' />
                            </svg>
                            Prescription
                          </h3>
                          <p className='text-sm text-gray-600 mt-1'>
                            By Dr. {prescription.doctorData?.name} | {new Date(prescription.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                          </p>
                        </div>
                        <button
                          onClick={() => openAccessModal(prescription)}
                          className='px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors'
                        >
                          <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                            <path d='M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z' />
                          </svg>
                          Manage Access
                        </button>
                      </div>
                    </div>

                    <div className='p-6 space-y-4'>
                      {/* Prescription Details */}
                      {prescription.diagnosis && (
                        <div className='p-4 bg-blue-50 border border-blue-200 rounded-lg'>
                          <p className='text-xs font-semibold text-blue-700 uppercase mb-2 flex items-center gap-2'>
                            <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                              <path fillRule='evenodd' d='M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z' clipRule='evenodd' />
                            </svg>
                            Prescription Details
                          </p>
                          <p className='text-sm text-gray-800 leading-relaxed'>{prescription.diagnosis}</p>
                        </div>
                      )}

                      {/* Follow-up Date */}
                      {prescription.followUpDate && (
                        <div className='p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-3'>
                          <svg className='w-6 h-6 text-amber-600 flex-shrink-0' fill='currentColor' viewBox='0 0 20 20'>
                            <path fillRule='evenodd' d='M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z' clipRule='evenodd' />
                          </svg>
                          <div>
                            <p className='text-xs font-medium text-amber-800'>Follow-up Date</p>
                            <p className='text-sm font-semibold text-amber-900'>{new Date(prescription.followUpDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                          </div>
                        </div>
                      )}

                      {/* Prescription Document */}
                      <div className='p-4 bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-lg'>
                        <div className='flex items-center gap-3'>
                          <svg className='w-10 h-10 text-indigo-600' fill='currentColor' viewBox='0 0 20 20'>
                            <path fillRule='evenodd' d='M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z' clipRule='evenodd' />
                          </svg>
                          <div className='flex-1'>
                            <p className='text-sm font-medium text-gray-900'>Prescription Document</p>
                            <p className='text-xs text-gray-600'>Stored on IPFS (Decentralized Storage)</p>
                          </div>
                          <button
                            onClick={() => openPreviewModal(prescription.pinataUrl)}
                            className='px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 flex items-center gap-2 transition-colors'
                          >
                            <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                              <path d='M10 12a2 2 0 100-4 2 2 0 000 4z' />
                              <path fillRule='evenodd' d='M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z' clipRule='evenodd' />
                            </svg>
                            View File
                          </button>
                        </div>
                      </div>

                      {/* Metadata */}
                      <div className='flex items-center gap-4 text-sm pt-2'>
                        {prescription.blockchainRecorded && (
                          <span className='text-green-600 flex items-center gap-1 bg-green-50 px-3 py-1 rounded-full'>
                            <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                              <path fillRule='evenodd' d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z' clipRule='evenodd' />
                            </svg>
                            Blockchain Verified
                          </span>
                        )}
                        <span className='text-gray-500 text-xs font-mono bg-gray-100 px-3 py-1 rounded'>
                          IPFS: {prescription.ipfsHash.substring(0, 15)}...
                        </span>
                      </div>

                      {/* Access Control List */}
                      {prescription.sharedWith && prescription.sharedWith.length > 0 && (
                        <div className='mt-4 pt-4 border-t'>
                          <h4 className='text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2'>
                            <svg className='w-4 h-4' fill='currentColor' viewBox='0 0 20 20'>
                              <path d='M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z' />
                            </svg>
                            Shared With:
                          </h4>
                          <div className='space-y-2'>
                            {prescription.sharedWith.filter(s => s.isActive).map((share, idx) => (
                              <div key={idx} className='flex justify-between items-center text-sm bg-gray-50 p-3 rounded-lg hover:bg-gray-100 transition-colors'>
                                <div className='flex items-center gap-3'>
                                  <div className='w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center'>
                                    <svg className='w-4 h-4 text-blue-600' fill='currentColor' viewBox='0 0 20 20'>
                                      <path fillRule='evenodd' d='M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z' clipRule='evenodd' />
                                    </svg>
                                  </div>
                                  <div>
                                    <p className='font-medium text-gray-800'>{share.doctorName}</p>
                                    <p className='text-xs text-gray-500 font-mono'>{share.doctorWalletAddress.substring(0, 10)}...{share.doctorWalletAddress.substring(share.doctorWalletAddress.length - 8)}</p>
                                  </div>
                                </div>
                                <button
                                  onClick={() => revokeAccess(prescription._id, share.doctorWalletAddress)}
                                  className='px-3 py-1.5 text-red-600 hover:bg-red-50 rounded-lg text-xs font-medium transition-colors'
                                >
                                  Revoke Access
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Access Management Modal */}
      {showAccessModal && (
        <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4'>
          <div className='bg-white rounded-lg max-w-md w-full'>
            <div className='p-6 border-b'>
              <h2 className='text-xl font-bold text-gray-900'>Grant Access</h2>
              <p className='text-sm text-gray-500 mt-1'>
                Share prescription with a doctor using their wallet address
              </p>
            </div>
            <div className='p-6'>
              <label className='block text-sm font-medium text-gray-700 mb-2'>
                Doctor Wallet Address
              </label>
              <input
                type='text'
                value={doctorWalletAddress}
                onChange={(e) => setDoctorWalletAddress(e.target.value)}
                placeholder='0x...'
                className='w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono'
              />
              <p className='text-xs text-gray-500 mt-2'>
                Enter the Ethereum wallet address of the doctor you want to share this prescription with
              </p>
            </div>
            <div className='p-6 border-t flex justify-end gap-3'>
              <button
                onClick={closeAccessModal}
                className='px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors'
              >
                Cancel
              </button>
              <button
                onClick={grantAccess}
                className='px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors'
              >
                Grant Access
              </button>
            </div>
          </div>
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

export default HealthRecords

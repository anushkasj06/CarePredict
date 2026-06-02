import React, { useContext, useEffect, useState } from 'react'
import { AdminContext } from '../../context/AdminContext'

const PendingClinics = () => {

  const { pendingClinics, loadingClinics, getPendingClinics, reviewClinic } = useContext(AdminContext)
  const [reviewNotes, setReviewNotes] = useState({})
  const [expandedClinic, setExpandedClinic] = useState(null)

  useEffect(() => {
    getPendingClinics()
  }, [])

  const handleApprove = (docId) => {
    reviewClinic(docId, 'approve', reviewNotes[docId] || '')
    setReviewNotes(prev => ({ ...prev, [docId]: '' }))
    setExpandedClinic(null)
  }

  const handleReject = (docId) => {
    const notes = reviewNotes[docId] || ''
    if (!notes.trim()) {
      alert('Please add a reason for rejection')
      return
    }
    reviewClinic(docId, 'reject', notes)
    setReviewNotes(prev => ({ ...prev, [docId]: '' }))
    setExpandedClinic(null)
  }

  if (loadingClinics) {
    return (
      <div className='m-5 w-full'>
        <p className='text-lg font-medium text-gray-600'>Loading pending clinics...</p>
      </div>
    )
  }

  return (
    <div className='m-5 w-full max-w-6xl'>
      <h1 className='text-xl font-semibold mb-1'>Pending Clinic Verifications</h1>
      <p className='text-sm text-gray-500 mb-6'>Review submitted documents and approve or reject clinic registrations</p>

      {pendingClinics.length === 0 ? (
        <div className='bg-white rounded-lg border p-10 text-center'>
          <p className='text-gray-500 text-lg'>No pending clinic verifications</p>
          <p className='text-gray-400 text-sm mt-1'>All clinic registrations have been reviewed</p>
        </div>
      ) : (
        <div className='space-y-4'>
          {pendingClinics.map((clinic) => (
            <div key={clinic._id} className='bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden'>
              {/*  Header row */}
              <div
                className='flex items-center gap-4 p-5 cursor-pointer hover:bg-gray-50 transition-colors'
                onClick={() => setExpandedClinic(expandedClinic === clinic._id ? null : clinic._id)}
              >
                <img
                  src={clinic.image}
                  alt={clinic.clinicName || clinic.name}
                  className='w-16 h-16 rounded-lg object-cover border'
                />
                <div className='flex-1 min-w-0'>
                  <div className='flex items-center gap-2'>
                    <h2 className='font-semibold text-gray-900 truncate'>{clinic.clinicName || clinic.name}</h2>
                    <span className='px-2 py-0.5 bg-yellow-100 text-yellow-800 text-xs font-medium rounded-full'>Pending</span>
                  </div>
                  <p className='text-sm text-gray-600'>Doctor: {clinic.name}</p>
                  <p className='text-sm text-gray-500'>{clinic.speciality} · {clinic.degree} · {clinic.experience} yrs exp</p>
                </div>
                <div className='text-sm text-gray-400'>
                  {new Date(clinic.date).toLocaleDateString()}
                </div>
                <svg
                  className={`w-5 h-5 text-gray-400 transition-transform ${expandedClinic === clinic._id ? 'rotate-180' : ''}`}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>

              {/*  Expanded details */}
              {expandedClinic === clinic._id && (
                <div className='border-t px-5 pb-5'>
                  <div className='grid grid-cols-1 md:grid-cols-2 gap-6 mt-4'>
                    {/*  Left: clinic info */}
                    <div className='space-y-3'>
                      <h3 className='font-medium text-gray-800 border-b pb-1'>Clinic Details</h3>
                      <div className='text-sm space-y-1.5'>
                        <p><span className='text-gray-500'>Clinic Name:</span> <span className='text-gray-900'>{clinic.clinicName || '—'}</span></p>
                        <p><span className='text-gray-500'>Doctor Name:</span> <span className='text-gray-900'>{clinic.name}</span></p>
                        <p><span className='text-gray-500'>Email:</span> <span className='text-gray-900'>{clinic.email}</span></p>
                        <p><span className='text-gray-500'>Speciality:</span> <span className='text-gray-900'>{clinic.speciality}</span></p>
                        <p><span className='text-gray-500'>Degree:</span> <span className='text-gray-900'>{clinic.degree}</span></p>
                        <p><span className='text-gray-500'>Experience:</span> <span className='text-gray-900'>{clinic.experience} years</span></p>
                        <p><span className='text-gray-500'>About:</span> <span className='text-gray-900'>{clinic.about}</span></p>
                        <p><span className='text-gray-500'>Address:</span> <span className='text-gray-900'>
                          {clinic.address ? `${clinic.address.line1 || ''}${clinic.address.line2 ? ', ' + clinic.address.line2 : ''}` : '—'}
                        </span></p>
                        <p><span className='text-gray-500'>Wallet:</span> <span className='text-gray-900 font-mono text-xs'>{clinic.walletAddress}</span></p>
                      </div>
                    </div>

                    {/*  Right: documents */}
                    <div className='space-y-3'>
                      <h3 className='font-medium text-gray-800 border-b pb-1'>Submitted Documents</h3>
                      <div className='space-y-3'>
                        {clinic.documents?.doctorLicenseUrl ? (
                          <a
                            href={clinic.documents.doctorLicenseUrl}
                            target='_blank'
                            rel='noopener noreferrer'
                            className='flex items-center gap-2 p-3 bg-blue-50 rounded-lg border border-blue-100 hover:bg-blue-100 transition-colors'
                          >
                            <svg className='w-5 h-5 text-blue-600' fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span className='text-sm text-blue-700 font-medium'>View Doctor License (IPFS)</span>
                          </a>
                        ) : (
                          <p className='text-sm text-red-500'>Doctor license not uploaded</p>
                        )}
                        {clinic.documents?.clinicLicenseUrl ? (
                          <a
                            href={clinic.documents.clinicLicenseUrl}
                            target='_blank'
                            rel='noopener noreferrer'
                            className='flex items-center gap-2 p-3 bg-green-50 rounded-lg border border-green-100 hover:bg-green-100 transition-colors'
                          >
                            <svg className='w-5 h-5 text-green-600' fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span className='text-sm text-green-700 font-medium'>View Clinic License (IPFS)</span>
                          </a>
                        ) : (
                          <p className='text-sm text-red-500'>Clinic license not uploaded</p>
                        )}
                      </div>

                      <div className='pt-4'>
                        <h3 className='font-medium text-gray-800 border-b pb-1 mb-3'>Review Notes (optional for approve, required for reject)</h3>
                        <textarea
                          value={reviewNotes[clinic._id] || ''}
                          onChange={(e) => setReviewNotes(prev => ({ ...prev, [clinic._id]: e.target.value }))}
                          placeholder='Add notes for this review...'
                          rows={3}
                          className='w-full border border-gray-300 rounded-lg p-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent'
                        />
                      </div>
                    </div>
                  </div>

                  {/*  Action buttons */}
                  <div className='flex items-center gap-3 mt-5 pt-4 border-t'>
                    <button
                      onClick={() => handleApprove(clinic._id)}
                      className='px-6 py-2.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors'
                    >
                      ✓ Approve Clinic
                    </button>
                    <button
                      onClick={() => handleReject(clinic._id)}
                      className='px-6 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors'
                    >
                      ✗ Reject Clinic
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default PendingClinics

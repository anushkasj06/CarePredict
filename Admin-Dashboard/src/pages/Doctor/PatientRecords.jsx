import React, { useContext, useEffect, useState, useMemo } from 'react'
import { DoctorContext } from '../../context/DoctorContext'
import { AppContext } from '../../context/AppContext'

const PatientRecords = () => {
  const { dToken, appointments, getAppointments } = useContext(DoctorContext)
  const { slotDateFormat, calculateAge } = useContext(AppContext)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedPatient, setSelectedPatient] = useState(null)

  useEffect(() => {
    if (dToken) {
      getAppointments()
    }
  }, [dToken])

  // Build unique patients list from all appointments
  const patients = useMemo(() => {
    const map = new Map()
    appointments.forEach(a => {
      if (!map.has(a.userId)) {
        map.set(a.userId, {
          id: a.userId,
          name: a.userData.name,
          image: a.userData.image,
          email: a.userData.email,
          phone: a.userData.phone,
          dob: a.userData.dob,
          gender: a.userData.gender,
          address: a.userData.address,
          appointments: []
        })
      }
      map.get(a.userId).appointments.push(a)
    })
    return Array.from(map.values())
  }, [appointments])

  const filteredPatients = patients.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.email && p.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
    p.id.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const PatientDetail = ({ patient }) => {
    const completed = patient.appointments.filter(a => a.isCompleted)
    const cancelled = patient.appointments.filter(a => a.cancelled)
    const upcoming = patient.appointments.filter(a => !a.isCompleted && !a.cancelled)

    return (
      <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
        <div className='px-6 py-4 border-b flex items-center justify-between'>
          <button
            onClick={() => setSelectedPatient(null)}
            className='text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1'
          >
            ← Back to Patients
          </button>
        </div>

        {/* Patient Info Header */}
        <div className='px-6 py-5 border-b bg-gray-50'>
          <div className='flex items-center gap-4'>
            <img className='w-16 h-16 rounded-full object-cover border-2 border-white shadow' src={patient.image} alt="" />
            <div>
              <h2 className='text-lg font-bold text-gray-800'>{patient.name}</h2>
              <div className='flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-gray-500'>
                {patient.email && <span>📧 {patient.email}</span>}
                {patient.phone && patient.phone !== '0000000000' && <span>📱 {patient.phone}</span>}
                {patient.gender && patient.gender !== 'Not Selected' && <span>👤 {patient.gender}</span>}
                {patient.dob && patient.dob !== 'Not Selected' && <span>🎂 Age {calculateAge(patient.dob)}</span>}
              </div>
              <p className='text-xs text-gray-400 mt-1 font-mono'>ID: {patient.id}</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className='grid grid-cols-3 gap-4 px-6 py-4 border-b'>
          <div className='text-center'>
            <p className='text-xl font-bold text-gray-800'>{patient.appointments.length}</p>
            <p className='text-xs text-gray-500'>Total Visits</p>
          </div>
          <div className='text-center'>
            <p className='text-xl font-bold text-green-600'>{completed.length}</p>
            <p className='text-xs text-gray-500'>Completed</p>
          </div>
          <div className='text-center'>
            <p className='text-xl font-bold text-orange-500'>{upcoming.length}</p>
            <p className='text-xs text-gray-500'>Upcoming</p>
          </div>
        </div>

        {/* Visit History */}
        <div className='px-6 py-4'>
          <p className='font-semibold text-gray-800 mb-3'>Visit History</p>
          <div className='space-y-2'>
            {patient.appointments
              .sort((a, b) => b.date - a.date)
              .map((appt, i) => (
                <div key={i} className='flex items-center gap-3 p-3 bg-gray-50 rounded-lg'>
                  <div className={`w-2 h-2 rounded-full ${appt.isCompleted ? 'bg-green-500' : appt.cancelled ? 'bg-red-400' : 'bg-orange-400'}`} />
                  <div className='flex-1'>
                    <p className='text-sm text-gray-800'>{slotDateFormat(appt.slotDate)} · {appt.slotTime}</p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-1 rounded ${
                    appt.isCompleted ? 'bg-green-50 text-green-600'
                    : appt.cancelled ? 'bg-red-50 text-red-400'
                    : 'bg-orange-50 text-orange-500'
                  }`}>
                    {appt.isCompleted ? 'Completed' : appt.cancelled ? 'Cancelled' : 'Upcoming'}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className='m-5 w-full max-w-6xl'>
      <div className='mb-6'>
        <h1 className='text-2xl font-bold text-gray-800'>Patient Records</h1>
        <p className='text-sm text-gray-500 mt-1'>View patients who have visited your clinic and their history</p>
      </div>

      {selectedPatient ? (
        <PatientDetail patient={selectedPatient} />
      ) : (
        <>
          {/* Search */}
          <div className='mb-4'>
            <input
              type='text'
              placeholder='Search by name, email, or patient ID...'
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className='w-full max-w-md border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
            />
          </div>

          {/* Patients Grid */}
          <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
            <div className='px-6 py-4 border-b'>
              <p className='font-semibold text-gray-800'>All Patients ({filteredPatients.length})</p>
            </div>

            {filteredPatients.length === 0 ? (
              <div className='text-center py-12 text-gray-400'>
                <span className='text-4xl block mb-2'>👥</span>
                <p>{searchTerm ? 'No patients match your search' : 'No patients yet'}</p>
              </div>
            ) : (
              filteredPatients.map((patient, index) => {
                const lastAppt = patient.appointments.sort((a, b) => b.date - a.date)[0]
                return (
                  <div
                    key={index}
                    onClick={() => setSelectedPatient(patient)}
                    className='flex items-center px-6 py-4 gap-4 border-b last:border-b-0 hover:bg-gray-50 cursor-pointer transition-colors'
                  >
                    <img className='w-11 h-11 rounded-full object-cover' src={patient.image} alt="" />
                    <div className='flex-1 min-w-0'>
                      <p className='text-sm font-medium text-gray-800 truncate'>{patient.name}</p>
                      <p className='text-xs text-gray-500'>
                        {patient.appointments.length} visit{patient.appointments.length !== 1 ? 's' : ''}
                        {lastAppt && ` · Last: ${slotDateFormat(lastAppt.slotDate)}`}
                      </p>
                    </div>
                    <div className='text-right'>
                      {patient.gender && patient.gender !== 'Not Selected' && (
                        <p className='text-xs text-gray-500'>{patient.gender}</p>
                      )}
                      {patient.dob && patient.dob !== 'Not Selected' && (
                        <p className='text-xs text-gray-400'>Age {calculateAge(patient.dob)}</p>
                      )}
                    </div>
                    <svg className='w-4 h-4 text-gray-300' fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                )
              })
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default PatientRecords

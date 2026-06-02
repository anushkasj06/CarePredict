import React, { useContext, useEffect, useState, useMemo } from 'react'
import { AppContext } from '../../context/AppContext'
import axios from 'axios'

const ClinicPatientRecords = () => {
  const { clinicToken, backendUrl } = useContext(AppContext)
  const [appointments, setAppointments] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedPatient, setSelectedPatient] = useState(null)

  const months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const formatDate = (slotDate) => {
    const d = slotDate.split('_')
    return `${d[0]} ${months[Number(d[1])]} ${d[2]}`
  }

  const calculateAge = (dob) => {
    if (!dob || dob === 'Not Selected') return null
    const today = new Date()
    const birthDate = new Date(dob)
    return today.getFullYear() - birthDate.getFullYear()
  }

  useEffect(() => {
    if (clinicToken) {
      const fetchAppts = async () => {
        try {
          const { data } = await axios.get(`${backendUrl}/api/doctor/appointments`, { headers: { dtoken: clinicToken } })
          if (data.success) setAppointments(data.appointments)
        } catch (error) { console.log(error) }
      }
      fetchAppts()
    }
  }, [clinicToken])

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
          appointments: []
        })
      }
      map.get(a.userId).appointments.push(a)
    })
    return Array.from(map.values())
  }, [appointments])

  const filtered = patients.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.email && p.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
    p.id.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (selectedPatient) {
    const pat = selectedPatient
    const completed = pat.appointments.filter(a => a.isCompleted)
    const upcoming = pat.appointments.filter(a => !a.isCompleted && !a.cancelled)
    const age = calculateAge(pat.dob)

    return (
      <div className='p-6 lg:p-8 max-w-6xl'>
        <button onClick={() => setSelectedPatient(null)} className='text-sm text-blue-600 hover:text-blue-700 font-medium mb-4 flex items-center gap-1'>
          ← Back to Patients
        </button>

        <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
          {/* Patient Info */}
          <div className='px-6 py-5 border-b bg-gray-50'>
            <div className='flex items-center gap-4'>
              <img className='w-16 h-16 rounded-full object-cover border-2 border-white shadow' src={pat.image} alt='' />
              <div>
                <h2 className='text-lg font-bold text-gray-800'>{pat.name}</h2>
                <div className='flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-gray-500'>
                  {pat.email && <span>📧 {pat.email}</span>}
                  {pat.phone && pat.phone !== '0000000000' && <span>📱 {pat.phone}</span>}
                  {pat.gender && pat.gender !== 'Not Selected' && <span>👤 {pat.gender}</span>}
                  {age && <span>🎂 Age {age}</span>}
                </div>
                <p className='text-xs text-gray-400 mt-1 font-mono'>ID: {pat.id}</p>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className='grid grid-cols-3 gap-4 px-6 py-4 border-b'>
            <div className='text-center'>
              <p className='text-xl font-bold text-gray-800'>{pat.appointments.length}</p>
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
              {pat.appointments.sort((a, b) => b.date - a.date).map((appt, i) => (
                <div key={i} className='flex items-center gap-3 p-3 bg-gray-50 rounded-lg'>
                  <div className={`w-2 h-2 rounded-full ${appt.isCompleted ? 'bg-green-500' : appt.cancelled ? 'bg-red-400' : 'bg-orange-400'}`} />
                  <div className='flex-1'>
                    <p className='text-sm text-gray-800'>{formatDate(appt.slotDate)} · {appt.slotTime}</p>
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
      </div>
    )
  }

  return (
    <div className='p-6 lg:p-8 max-w-6xl'>
      <div className='mb-6'>
        <h1 className='text-2xl font-bold text-gray-900'>Patient Records</h1>
        <p className='text-gray-500 text-sm mt-1'>View patients who have visited your clinic and their history</p>
      </div>

      <div className='mb-4'>
        <input
          type='text'
          placeholder='Search by name, email, or patient ID...'
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className='w-full max-w-md border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent'
        />
      </div>

      <div className='bg-white rounded-xl border border-gray-100 overflow-hidden'>
        <div className='px-6 py-4 border-b'>
          <p className='font-semibold text-gray-800'>All Patients ({filtered.length})</p>
        </div>

        {filtered.length === 0 ? (
          <div className='text-center py-12 text-gray-400'>
            <span className='text-4xl block mb-2'>👥</span>
            <p>{searchTerm ? 'No patients match your search' : 'No patients yet'}</p>
          </div>
        ) : (
          filtered.map((patient, i) => {
            const lastAppt = [...patient.appointments].sort((a, b) => b.date - a.date)[0]
            const age = calculateAge(patient.dob)
            return (
              <div
                key={i}
                onClick={() => setSelectedPatient(patient)}
                className='flex items-center px-6 py-4 gap-4 border-b last:border-b-0 hover:bg-gray-50 cursor-pointer transition-colors'
              >
                <img className='w-11 h-11 rounded-full object-cover' src={patient.image} alt='' />
                <div className='flex-1 min-w-0'>
                  <p className='text-sm font-medium text-gray-800 truncate'>{patient.name}</p>
                  <p className='text-xs text-gray-500'>
                    {patient.appointments.length} visit{patient.appointments.length !== 1 ? 's' : ''}
                    {lastAppt && ` · Last: ${formatDate(lastAppt.slotDate)}`}
                  </p>
                </div>
                <div className='text-right'>
                  {patient.gender && patient.gender !== 'Not Selected' && (
                    <p className='text-xs text-gray-500'>{patient.gender}</p>
                  )}
                  {age && <p className='text-xs text-gray-400'>Age {age}</p>}
                </div>
                <svg className='w-4 h-4 text-gray-300' fill='none' viewBox='0 0 24 24' stroke='currentColor'>
                  <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 5l7 7-7 7' />
                </svg>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default ClinicPatientRecords

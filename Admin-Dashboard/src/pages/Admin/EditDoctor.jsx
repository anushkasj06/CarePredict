import React, { useContext, useState, useEffect } from 'react'
import { assets } from '../../assets/assets'
import { AdminContext } from '../../context/AdminContext'
import { toast } from 'react-toastify'
import axios from 'axios'
import { useParams, useNavigate } from 'react-router-dom'

const EditDoctor = () => {
  const { docId } = useParams()
  const navigate = useNavigate()

  const [docImg, setDocImg] = useState(null)
  const [currentImage, setCurrentImage] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [experience, setExperience] = useState('1 Year')
  const [fees, setFees] = useState('')
  const [about, setAbout] = useState('')
  const [speciality, setSpeciality] = useState('General physician')
  const [degree, setDegree] = useState('')
  const [address1, setAddress1] = useState('')
  const [address2, setAddress2] = useState('')
  const [available, setAvailable] = useState(true)
  const [loading, setLoading] = useState(true)

  const { backendUrl, adminToken, getAllDoctors } = useContext(AdminContext)

  // Fetch doctor details on mount
  useEffect(() => {
    const fetchDoctor = async () => {
      try {
        const { data } = await axios.get(backendUrl + '/api/admin/doctor/' + docId, {
          headers: { atoken: adminToken }
        })
        if (data.success) {
          const doc = data.doctor
          setName(doc.name)
          setEmail(doc.email)
          setExperience(doc.experience)
          setFees(doc.fees)
          setAbout(doc.about)
          setSpeciality(doc.speciality)
          setDegree(doc.degree)
          setAddress1(doc.address?.line1 || '')
          setAddress2(doc.address?.line2 || '')
          setAvailable(doc.available)
          setCurrentImage(doc.image)
          setLoading(false)
        } else {
          toast.error(data.message)
          navigate('/doctor-list')
        }
      } catch (error) {
        toast.error(error.message)
        navigate('/doctor-list')
      }
    }

    if (adminToken && docId) {
      fetchDoctor()
    }
  }, [adminToken, docId])

  const onSubmitHandler = async (event) => {
    event.preventDefault()

    try {
      const formData = new FormData()
      if (docImg) {
        formData.append('image', docImg)
      }
      formData.append('docId', docId)
      formData.append('name', name)
      formData.append('email', email)
      formData.append('experience', experience)
      formData.append('fees', Number(fees))
      formData.append('about', about)
      formData.append('speciality', speciality)
      formData.append('degree', degree)
      formData.append('available', available)
      formData.append('address', JSON.stringify({ line1: address1, line2: address2 }))

      const { data } = await axios.post(backendUrl + '/api/admin/edit-doctor', formData, {
        headers: { 'Content-Type': 'multipart/form-data', atoken: adminToken },
      })

      if (data.success) {
        toast.success(data.message)
        getAllDoctors()
        navigate('/doctor-list')
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
      console.log(error)
    }
  }

  if (loading) {
    return (
      <div className='m-5 w-full flex justify-center items-center'>
        <p className='text-lg'>Loading doctor details...</p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmitHandler} className='m-5 w-full'>
      <p className='mb-3 text-lg font-medium'>Edit Doctor</p>
      <div className='bg-white px-8 py-8 border rounded w-full max-w-4xl max-h-[80vh] overflow-y-scroll'>
        <div className='flex items-center gap-4 mb-8 text-gray-500'>
          <label htmlFor="doc-img">
            <img 
              className='w-16 h-16 bg-gray-200 rounded-full cursor-pointer object-cover' 
              src={docImg ? URL.createObjectURL(docImg) : currentImage || assets.upload_area} 
              alt="" 
            />
          </label>
          <input onChange={(e) => setDocImg(e.target.files[0])} type="file" id='doc-img' hidden />
          <p>Upload doctor <br /> picture</p>
        </div>

        <div className='flex flex-col lg:flex-row items-start gap-10 text-gray-600'>
          <div className='w-full lg:flex-1 flex flex-col gap-4'>
            <div className='flex-1 flex flex-col gap-1'>
              <p>Doctor name</p>
              <input 
                onChange={(e) => setName(e.target.value)} 
                value={name} 
                className='border rounded px-3 py-2' 
                type="text" 
                placeholder='Name (Dr. prefix will be added automatically)' 
                required 
              />
              <span className='text-xs text-gray-400'>The "Dr." prefix will be added automatically if not present</span>
            </div>

            <div className='flex-1 flex flex-col gap-1'>
              <p>Doctor Email</p>
              <input 
                onChange={(e) => setEmail(e.target.value)} 
                value={email} 
                className='border rounded px-3 py-2 bg-gray-100' 
                type="email" 
                placeholder='Email' 
                disabled 
              />
              <span className='text-xs text-gray-400'>Email cannot be changed</span>
            </div>

            <div className='flex-1 flex flex-col gap-1'>
              <p>Experience</p>
              <select onChange={(e) => setExperience(e.target.value)} value={experience} className='border rounded px-3 py-2'>
                <option value="1 Year">1 Year</option>
                <option value="2 Year">2 Year</option>
                <option value="3 Year">3 Year</option>
                <option value="4 Year">4 Year</option>
                <option value="5 Year">5 Year</option>
                <option value="6 Year">6 Year</option>
                <option value="7 Year">7 Year</option>
                <option value="8 Year">8 Year</option>
                <option value="9 Year">9 Year</option>
                <option value="10 Year">10 Year</option>
              </select>
            </div>

            <div className='flex-1 flex flex-col gap-1'>
              <p>Fees</p>
              <input 
                onChange={(e) => setFees(e.target.value)} 
                value={fees} 
                className='border rounded px-3 py-2' 
                type="number" 
                placeholder='fees' 
                required 
              />
            </div>

            <div className='flex items-center gap-2'>
              <input 
                type="checkbox" 
                id="available" 
                checked={available} 
                onChange={(e) => setAvailable(e.target.checked)}
                className='w-4 h-4'
              />
              <label htmlFor="available">Available for appointments</label>
            </div>
          </div>

          <div className='w-full lg:flex-1 flex flex-col gap-4'>
            <div className='flex-1 flex flex-col gap-1'>
              <p>Speciality</p>
              <select onChange={(e) => setSpeciality(e.target.value)} value={speciality} className='border rounded px-3 py-2'>
                <option value="General physician">General physician</option>
                <option value="Gynaecologist">Gynaecologist</option>
                <option value="Dermatologist">Dermatologist</option>
                <option value="Pediatricians">Pediatricians</option>
                <option value="Neurologist">Neurologist</option>
                <option value="Gastroenterologist">Gastroenterologist</option>
              </select>
            </div>

            <div className='flex-1 flex flex-col gap-1'>
              <p>Education</p>
              <input 
                onChange={(e) => setDegree(e.target.value)} 
                value={degree} 
                className='border rounded px-3 py-2' 
                type="text" 
                placeholder='Education' 
                required 
              />
            </div>

            <div className='flex-1 flex flex-col gap-1'>
              <p>Address</p>
              <input 
                onChange={(e) => setAddress1(e.target.value)} 
                value={address1} 
                className='border rounded px-3 py-2' 
                type="text" 
                placeholder='Address line 1' 
                required 
              />
              <input 
                onChange={(e) => setAddress2(e.target.value)} 
                value={address2} 
                className='border rounded px-3 py-2' 
                type="text" 
                placeholder='Address line 2' 
                required 
              />
            </div>
          </div>
        </div>

        <div>
          <p className='mt-4 mb-2'>About Doctor</p>
          <textarea 
            onChange={(e) => setAbout(e.target.value)} 
            value={about} 
            className='w-full px-4 pt-2 border rounded' 
            placeholder='Write about doctor' 
            rows={5} 
            required 
          />
        </div>

        <div className='flex gap-4 mt-4'>
          <button 
            type='submit' 
            className='bg-primary px-10 py-3 text-white rounded-full hover:bg-primary/90 transition-all'
          >
            Update Doctor
          </button>
          <button 
            type='button' 
            onClick={() => navigate('/doctor-list')}
            className='bg-gray-500 px-10 py-3 text-white rounded-full hover:bg-gray-600 transition-all'
          >
            Cancel
          </button>
        </div>
      </div>
    </form>
  )
}

export default EditDoctor

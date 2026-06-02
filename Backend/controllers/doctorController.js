import doctorModel from '../models/doctorModel.js'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import appointmentModel from '../models/appointmentModel.js'
import { v2 as cloudinary } from 'cloudinary'
import userModel from '../models/userModel.js'
import validator from 'validator'
import { uploadToPinata } from '../services/pinataService.js'
import { deleteCalendarEvent } from '../services/googleCalendarService.js'

// Simple Ethereum address format check (0x + 40 hex chars)
const isValidWalletAddress = (address = '') => {
      return /^0x[a-fA-F0-9]{40}$/.test(address)
}

// Public clinic (doctor) self-signup. After this, admin must verify documents.
const registerClinic = async (req, res) => {
      try {
            const { name, email, password, speciality, degree, experience, about, fees, address, walletAddress, clinicName } = req.body
            const files = req.files || {}
            const imageFile = files.image && files.image[0]
            const doctorLicenseFile = files.doctorLicense && files.doctorLicense[0]
            const clinicLicenseFile = files.clinicLicense && files.clinicLicense[0]

            // Graceful, explicit validation of required fields
            const missingFields = []

            if (!name || !name.toString().trim()) missingFields.push('Doctor name')
            if (!clinicName || !clinicName.toString().trim()) missingFields.push('Clinic name')
            if (!email || !email.toString().trim()) missingFields.push('Email')
            if (!password || !password.toString().trim()) missingFields.push('Password')
            if (!speciality || !speciality.toString().trim()) missingFields.push('Speciality')
            if (!degree || !degree.toString().trim()) missingFields.push('Degree')
            if (!experience || !experience.toString().trim()) missingFields.push('Experience')
            if (!about || !about.toString().trim()) missingFields.push('About clinic')
            if (!walletAddress || !walletAddress.toString().trim()) missingFields.push('Wallet address')

            let parsedAddress = null
            if (!address) {
                  missingFields.push('Clinic address')
            } else {
                  try {
                        parsedAddress = typeof address === 'string' ? JSON.parse(address) : address
                        if (!parsedAddress.line1 || !parsedAddress.line1.toString().trim()) {
                              missingFields.push('Clinic address line 1')
                        }
                  } catch (e) {
                        missingFields.push('Clinic address (invalid format)')
                  }
            }

            if (missingFields.length > 0) {
                  return res.json({
                        success: false,
                        message: `Missing or invalid details: ${missingFields.join(', ')}`,
                  })
            }

            if (!validator.isEmail(email)) {
                  return res.json({ success: false, message: 'Please enter a valid email' })
            }

            if (password.length < 8) {
                  return res.json({ success: false, message: 'Password should be of 8 characters' })
            }

            if (!isValidWalletAddress(walletAddress)) {
                  return res.json({ success: false, message: 'Invalid wallet address' })
            }

            if (!imageFile || !doctorLicenseFile || !clinicLicenseFile) {
                  return res.json({ success: false, message: 'Profile image, doctor license and clinic license are required' })
            }

            // Enforce unique email and wallet across patients and clinics
            const existingEmailDoctor = await doctorModel.findOne({ email })
            const existingEmailUser = await userModel.findOne({ email })
            if (existingEmailDoctor || existingEmailUser) {
                  return res.json({ success: false, message: 'Email already in use' })
            }

            const existingWalletDoctor = await doctorModel.findOne({ walletAddress })
            const existingWalletUser = await userModel.findOne({ walletAddress })
            if (existingWalletDoctor || existingWalletUser) {
                  return res.json({ success: false, message: 'Wallet already linked to another account' })
            }

            const salt = await bcrypt.genSalt(10)
            const hashedPassword = await bcrypt.hash(password, salt)

            const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: 'image' })
            const imageUrl = imageUpload.secure_url

            const timestamp = new Date().toISOString().split('T')[0] // YYYY-MM-DD
            const baseName = (clinicName || name || 'clinic').replace(/[^a-zA-Z0-9]/g, '')

            // Upload doctor license to Pinata (IPFS)
            const doctorLicenseExt = doctorLicenseFile.originalname.split('.').pop()
            const doctorLicenseFileName = `DOCTOR_${baseName}_License_${timestamp}.${doctorLicenseExt}`
            const doctorLicenseResult = await uploadToPinata(doctorLicenseFile.path, doctorLicenseFileName, {
                  category: 'verification',
                  documentType: 'DoctorLicense',
                  clinicName: clinicName || name,
                  role: 'CLINIC'
            })

            // Upload clinic license to Pinata (IPFS)
            const clinicLicenseExt = clinicLicenseFile.originalname.split('.').pop()
            const clinicLicenseFileName = `CLINIC_${baseName}_License_${timestamp}.${clinicLicenseExt}`
            const clinicLicenseResult = await uploadToPinata(clinicLicenseFile.path, clinicLicenseFileName, {
                  category: 'verification',
                  documentType: 'ClinicLicense',
                  clinicName: clinicName || name,
                  role: 'CLINIC'
            })

            const normalizedFees = Number(fees) || 0

            const doctorData = {
                  name,
                  clinicName: clinicName || '',
                  email,
                  password: hashedPassword,
                  walletAddress,
                  image: imageUrl,
                  speciality,
                  degree,
                  experience,
                  about,
                  fees: normalizedFees,
                  address: parsedAddress || (typeof address === 'string' ? JSON.parse(address) : address),
                  date: Date.now(),
                  isClinic: true,
                  verificationStatus: 'pending',
                  documents: {
                        doctorLicenseUrl: doctorLicenseResult.url,
                        clinicLicenseUrl: clinicLicenseResult.url
                  }
            }

            const newDoctor = new doctorModel(doctorData)
            await newDoctor.save()

            res.json({ success: true, message: 'Clinic registered successfully. Awaiting admin verification.' })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const changeAvailability = async (req, res) => {
      try {
            const { docId } = req.body
            const docData = await doctorModel.findById(docId)
            await doctorModel.findByIdAndUpdate(docId, { available: !docData.available })
            res.json({ success: true, message: 'Availability Changed' })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const doctorList = async (req, res) => {
      try {
            const doctors = await doctorModel.find({ isClinic: true, verificationStatus: 'approved' }).select(['-password', '-email'])
            res.json({ success: true, doctors })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const loginDoctor = async (req, res) => {
      try {
            const { email, password, walletAddress } = req.body
            const doctor = await doctorModel.findOne({ email })

            if (!doctor) {
                  return res.json({ success: false, message: "Invalid credentials" })
            }

            // Clinic must be approved by admin before accessing dashboard
            if (doctor.verificationStatus === 'pending') {
                  return res.json({
                        success: false,
                        message: 'Your clinic registration is under review. Our team will verify your documents and you will receive a confirmation email within 2–3 business days. Thank you for your patience!'
                  })
            }
            if (doctor.verificationStatus === 'rejected') {
                  return res.json({
                        success: false,
                        message: 'Your clinic registration was not approved. Please contact support at udaysapate212@gmail.com for more details.'
                  })
            }

            const isMatch = await bcrypt.compare(password, doctor.password)

            if (!isMatch) {
                  return res.json({ success: false, message: "Invalid credentials" })
            }

            // Skip wallet checks for dev test clinic
            const isTestClinic = process.env.TEST_CLINIC_EMAIL && email === process.env.TEST_CLINIC_EMAIL

            if (!isTestClinic) {
                  if (!walletAddress || !isValidWalletAddress(walletAddress)) {
                        return res.json({ success: false, message: "Valid wallet address required" })
                  }

                  if (doctor.walletAddress !== walletAddress) {
                        return res.json({ success: false, message: "Wallet does not match registered clinic" })
                  }
            }

            const token = jwt.sign({ id: doctor._id }, process.env.JWT_SECRET)
            res.json({ success: true, token })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const appointmentsDoctor = async (req, res) => {
      try {
            const { docId } = req.body
            const appointments = await appointmentModel.find({ docId })
            res.json({ success: true, appointments })
      }
      catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const appointmentComplete = async (req, res) => {
      try {
            const { docId, appointmentId } = req.body
            const appointmentData = await appointmentModel.findById(appointmentId)

            if (appointmentData && appointmentData.docId === docId) {
                  await appointmentModel.findByIdAndUpdate(appointmentId, { isCompleted: true })
                  return res.json({ success: true, message: "Appointment Completed" })
            } else {
                  return res.json({ success: false, message: "Mark failed" })
            }
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const appointmentCancel = async (req, res) => {
      try {
            const { docId, appointmentId } = req.body
            const appointmentData = await appointmentModel.findById(appointmentId)

            if (appointmentData && appointmentData.docId === docId) {
                  await appointmentModel.findByIdAndUpdate(appointmentId, { cancelled: true })
                  
                  // Delete from Google Calendar if synced
                  if (appointmentData.googleEventId) {
                        try {
                              await deleteCalendarEvent(docId, appointmentData.googleEventId)
                        } catch (calendarError) {
                              console.error('Failed to delete calendar event:', calendarError)
                        }
                  }
                  
                  return res.json({ success: true, message: "Appointment Cancelled" })
            } else {
                  return res.json({ success: false, message: "Cancellation failed" })
            }
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const doctorDashboard = async (req, res) => {
      try {
            const { docId } = req.body
            const appointments = await appointmentModel.find({ docId })

            let earnings = 0
            appointments.map((item) => {
                  if (item.isCompleted || item.payment) {
                        earnings += item.amount
                  }
            })

            let patients = []
            appointments.map((item) => {
                  if (!patients.includes(item.userId)) {
                        patients.push(item.userId)
                  }
            })

            const dashData = {
                  earnings,
                  appointments: appointments.length,
                  patients: patients.length,
                  latestAppointments: appointments.reverse().slice(0, 5)
            }
            res.json({ success: true, dashData })
      }
      catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const doctorProfile = async (req, res) => {
      try {
            const { docId } = req.body
            const profileData = await doctorModel.findById(docId).select('-password')
            res.json({ success: true, profileData })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const updateDoctorProfile = async (req, res) => {
      try {
            const { docId, fees, address, available } = req.body
            let updateFields = { fees, address, available }
            // If image file is present, upload to Cloudinary
            if (req.file) {
                  const imageUpload = await cloudinary.uploader.upload(req.file.path, { resource_type: 'image' })
                  updateFields.image = imageUpload.secure_url
            }
            await doctorModel.findByIdAndUpdate(docId, updateFields)
            res.json({ success: true, message: "Profile Updated" })
      }
      catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

export {
      registerClinic,
      changeAvailability,
      doctorList,
      loginDoctor,
      appointmentsDoctor,
      appointmentComplete,
      appointmentCancel,
      doctorDashboard,
      doctorProfile,
      updateDoctorProfile
}
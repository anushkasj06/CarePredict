import validator from 'validator'
import bcrypt from 'bcrypt'
import { v2 as cloudinary } from 'cloudinary'
import doctorModel from '../models/doctorModel.js'
import jwt from 'jsonwebtoken'
import appointmentModel from '../models/appointmentModel.js'
import userModel from '../models/userModel.js'

// Helper function to format doctor name with proper "Dr." prefix
const formatDoctorName = (name) => {
      if (!name) return name
      // Trim the input first
      let trimmedName = name.trim()
      // Check if name already starts with proper "Dr. " (exact match)
      if (trimmedName.startsWith('Dr. ')) {
            return trimmedName
      }
      // Remove any existing "Dr." or "Dr" prefix (case insensitive, with or without dot/spaces)
      let cleanName = trimmedName.replace(/^dr\.?\s*/i, '').trim()
      // Add proper "Dr." prefix
      return `Dr. ${cleanName}`
}

const addDoctor = async (req, res) => {
      try {
            const { name, email, password, speciality, degree, experience, about, fees, address, walletAddress, clinicName } = req.body
            const imageFile = req.file
            if (!name || !email || !password || !speciality || !degree || !experience || !about || !fees || !address || !walletAddress) {
                  return res.json({ success: false, message: "Missing Details" })
            }

            if (!imageFile) {
                  return res.json({ success: false, message: "Image file is required" });
            }

            if (!validator.isEmail(email)) {
                  return res.json({ success: false, message: "Please enter a valid email" })
            }

            if (password.length < 8) {
                  return res.json({ success: false, message: "Password should be of 8 character" })
            }

            const salt = await bcrypt.genSalt(10)
            const hashedPassword = await bcrypt.hash(password, salt)

            const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: "image" })
            const imageUrl = imageUpload.secure_url

            // Format name with proper "Dr." prefix
            const formattedName = formatDoctorName(name)

            const doctorData = {
                  name: formattedName,
                  clinicName: clinicName || '',
                  email,
                  image: imageUrl,
                  password: hashedPassword,
                  walletAddress,
                  speciality,
                  degree,
                  experience,
                  about,
                  fees,
                  address: address,
                  date: Date.now(),
                  verificationStatus: 'approved'
            }

            const newDoctor = new doctorModel(doctorData)
            await newDoctor.save()

            res.json({ success: true, message: "Doctor Added" })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const loginAdmin = async (req, res) => {
      try {
            const { email, password } = req.body;

            if (email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD) {

                  const token = jwt.sign({ email }, process.env.JWT_SECRET)
                  res.json({ success: true, token })
            } else {
                  res.json({ success: false, message: "Invalid Credentials" });
            }
      } catch (error) {
            console.error(error);
            res.json({ success: false, message: error.message });
      }
}

const allDoctors = async (req, res) => {
      try {
            const doctors = await doctorModel.find({}).select('-password')
            res.json({ success: true, doctors })

      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const appointmentsAdmin = async (req, res) => {
      try {
            const appointments = await appointmentModel.find({})
            res.json({ success: true, appointments })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const appointmentCancel = async (req, res) => {
      try {
            const { appointmentId } = req.body;

            const appointmentData = await appointmentModel.findById(appointmentId);
            if (!appointmentData) {
                  return res.json({ success: false, message: "Appointment not found" });
            }

            await appointmentModel.findByIdAndUpdate(appointmentId, { cancelled: true });

            const { docId, slotDate, slotTime } = appointmentData;

            const doctorData = await doctorModel.findById(docId);
            if (!doctorData) {
                  return res.json({ success: false, message: "Doctor not found" });
            }

            let slots_booked = doctorData.slots_booked;
            slots_booked[slotDate] = slots_booked[slotDate].filter(e => e !== slotTime);

            await doctorModel.findByIdAndUpdate(docId, { slots_booked });

            res.json({ success: true, message: "Appointment Cancelled" });
      } catch (error) {
            console.log(error);
            res.json({ success: false, message: error.message });
      }
};

const adminDashboard = async (req, res) => {
      try {
            const doctors = await doctorModel.find({})
            const users = await userModel.find({})
            const appointments = await appointmentModel.find({})

            const pendingClinicsCount = await doctorModel.countDocuments({ isClinic: true, verificationStatus: 'pending' })

            const dashData = {
                  doctors: doctors.length,
                  appointments: appointments.length,
                  patients: users.length,
                  pendingClinics: pendingClinicsCount,
                  latestAppointments: appointments.reverse().slice(0, 5)
            }
            res.json({ success: true, dashData })

      }
      catch (error) {
            console.log(error);
            res.json({ success: false, message: error.message });
      }
}

// List clinics (doctors) that are waiting for manual verification
const pendingClinics = async (req, res) => {
      try {
            const clinics = await doctorModel.find({ verificationStatus: 'pending' }).select('-password')
            res.json({ success: true, clinics })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

// Approve or reject a clinic after manual document verification
const reviewClinic = async (req, res) => {
      try {
            const { docId, action, notes } = req.body

            if (!docId || !['approve', 'reject'].includes(action)) {
                  return res.json({ success: false, message: 'Invalid review request' })
            }

            const update = {
                  verificationStatus: action === 'approve' ? 'approved' : 'rejected',
                  verificationNotes: notes || ''
            }

            await doctorModel.findByIdAndUpdate(docId, update)
            res.json({ success: true, message: `Clinic ${action}d successfully` })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

// Get single doctor by ID
const getDoctor = async (req, res) => {
      try {
            const { docId } = req.params
            const doctor = await doctorModel.findById(docId).select('-password')
            
            if (!doctor) {
                  return res.json({ success: false, message: "Doctor not found" })
            }
            
            res.json({ success: true, doctor })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

// Edit doctor details
const editDoctor = async (req, res) => {
      try {
            const { docId, name, speciality, degree, experience, about, fees, address, available } = req.body
            const imageFile = req.file

            if (!docId) {
                  return res.json({ success: false, message: "Doctor ID is required" })
            }

            const doctor = await doctorModel.findById(docId)
            if (!doctor) {
                  return res.json({ success: false, message: "Doctor not found" })
            }

            // Format name with proper "Dr." prefix
            const formattedName = name ? formatDoctorName(name) : doctor.name

            // Build update object
            const updateData = {
                  name: formattedName,
                  speciality: speciality || doctor.speciality,
                  degree: degree || doctor.degree,
                  experience: experience || doctor.experience,
                  about: about || doctor.about,
                  fees: fees || doctor.fees,
                  address: address ? (typeof address === 'string' ? JSON.parse(address) : address) : doctor.address,
                  available: available !== undefined ? (available === 'true' || available === true) : doctor.available
            }

            // Handle image upload if new image is provided
            if (imageFile) {
                  const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: "image" })
                  updateData.image = imageUpload.secure_url
            }

            await doctorModel.findByIdAndUpdate(docId, updateData)

            res.json({ success: true, message: "Doctor updated successfully" })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

export {
      addDoctor,
      loginAdmin,
      allDoctors,
      appointmentsAdmin,
      appointmentCancel,
      adminDashboard,
      getDoctor,
      editDoctor,
      pendingClinics,
      reviewClinic
}
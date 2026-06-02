import express from 'express'
import { appointmentCancel, appointmentComplete, appointmentsDoctor, doctorDashboard, doctorList, loginDoctor, doctorProfile, updateDoctorProfile, registerClinic } from '../controllers/doctorController.js'
import { createPrescription, getDoctorPrescriptions, getPrescriptionByAppointment } from '../controllers/prescriptionController.js'
import authDoctor from '../middlewares/authDoctor.js'
import upload from '../middlewares/multer.js'

const doctorRouter = express.Router()

doctorRouter.get('/list', doctorList)
doctorRouter.post('/register', upload.fields([
	{ name: 'image', maxCount: 1 },
	{ name: 'doctorLicense', maxCount: 1 },
	{ name: 'clinicLicense', maxCount: 1 }
]), registerClinic)
doctorRouter.post('/login', loginDoctor)
doctorRouter.get('/appointments', authDoctor, appointmentsDoctor)
doctorRouter.post('/complete-appointment', authDoctor, appointmentComplete)
doctorRouter.post('/cancel-appointment', authDoctor, appointmentCancel)
doctorRouter.get('/dashboard', authDoctor, doctorDashboard)
doctorRouter.get('/profile', authDoctor, doctorProfile)
doctorRouter.post('/update-profile', authDoctor, upload.single('image'), updateDoctorProfile)

// Prescription routes
doctorRouter.post('/create-prescription', authDoctor, upload.single('file'), createPrescription)
doctorRouter.get('/prescriptions', authDoctor, getDoctorPrescriptions)
doctorRouter.get('/prescription/:appointmentId', authDoctor, getPrescriptionByAppointment)

export default doctorRouter
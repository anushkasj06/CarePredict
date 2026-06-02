import express from 'express'
import { addDoctor, adminDashboard, allDoctors, appointmentCancel, appointmentsAdmin, loginAdmin, getDoctor, editDoctor, pendingClinics, reviewClinic } from '../controllers/adminController.js'
import upload from '../middlewares/multer.js'
import authAdmin from '../middlewares/authAdmin.js'
import { changeAvailability } from '../controllers/doctorController.js'

const adminRouter = express.Router()

adminRouter.post('/add-doctor', authAdmin, upload.single('image'), addDoctor)
adminRouter.post('/login', loginAdmin)
adminRouter.post('/all-doctors', authAdmin, allDoctors)
adminRouter.post('/change-availability', authAdmin, changeAvailability)
adminRouter.get('/appointments', authAdmin, appointmentsAdmin)
adminRouter.post('/cancel-appointment', authAdmin, appointmentCancel)
adminRouter.get('/dashboard', authAdmin, adminDashboard)
adminRouter.get('/doctor/:docId', authAdmin, getDoctor)
adminRouter.post('/edit-doctor', authAdmin, upload.single('image'), editDoctor)

// Clinic verification workflow
adminRouter.get('/pending-clinics', authAdmin, pendingClinics)
adminRouter.post('/review-clinic', authAdmin, reviewClinic)

export default adminRouter
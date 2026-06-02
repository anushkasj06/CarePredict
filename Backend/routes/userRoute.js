import express from 'express'
import { bookAppointment, cancelAppointment, getProfile, listAppointment, loginUser, paymentRazorpay, registerUser, updateProfile, updateHealthProfile, verifyRazorpay, recordMobileSensorData, getHealthDataForPrediction } from '../controllers/userController.js'
import { getPatientPrescriptions, grantAccess, revokeAccess } from '../controllers/prescriptionController.js'
import authUser from '../middlewares/authUser.js'
import upload from '../middlewares/multer.js'

const userRouter = express.Router()

userRouter.post('/register', registerUser)
userRouter.post('/login', loginUser)
userRouter.get('/get-profile', authUser, getProfile)
userRouter.post('/update-profile', upload.single('image'), authUser, updateProfile)
userRouter.post('/update-health-profile', authUser, updateHealthProfile)
userRouter.post('/book-appointment', authUser, bookAppointment)
userRouter.get('/appointments', authUser, listAppointment)
userRouter.post('/cancel-appointment', authUser, cancelAppointment)
userRouter.post('/payment-razorpay', authUser, paymentRazorpay)
userRouter.post('/verifyRazorpay', authUser, verifyRazorpay)

// Prescription routes
userRouter.get('/prescriptions', authUser, getPatientPrescriptions)
userRouter.post('/prescription/grant-access', authUser, grantAccess)
userRouter.post('/prescription/revoke-access', authUser, revokeAccess)

// Mobile sensor data routes
userRouter.post('/sensor-data', authUser, recordMobileSensorData)
userRouter.get('/health-data-for-prediction', authUser, getHealthDataForPrediction)

export default userRouter
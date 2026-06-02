import validator from 'validator'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import userModel from '../models/userModel.js'
import { v2 as cloudinary } from 'cloudinary'
import doctorModel from '../models/doctorModel.js'
import appointmentModel from '../models/appointmentModel.js'
import mobileSensorModel from '../models/mobileSensorModel.js'
import WatchBloodPressure from '../models/watchBloodPressureModel.js'
import WatchHeartRate from '../models/watchHeartRateModel.js'
import WatchStressLevel from '../models/watchStressLevelModel.js'
import razorpay from 'razorpay'
import { createCalendarEvent, isSlotAvailable, deleteCalendarEvent, isDemoCalendarConfigured } from '../services/googleCalendarService.js'

// Simple Ethereum address format check (0x + 40 hex chars)
const isValidWalletAddress = (address = '') => {
      return /^0x[a-fA-F0-9]{40}$/.test(address)
}

const registerUser = async (req, res) => {
      try {
            const {
                  name,
                  email,
                  password,
                  walletAddress,
                  phone,
                  gender,
                  dob,
                  whatsappNumber,
                  whatsappSameAsPhone,
                  consentWhatsApp,
                  consentSms,
                  consentEmail,
                  acceptedTerms
            } = req.body

            if (!name || !email || !password || !walletAddress || !phone) {
                  return res.json({ success: false, meassage: "Missing Details" })
            }
            if (!validator.isEmail(email)) {
                  return res.json({ success: false, meassage: "Enter a valid email" })
            }
            if (password.length < 8) {
                  return res.json({ success: false, meassage: "Password should be of 8 characters" })
            }

            if (!isValidWalletAddress(walletAddress)) {
                  return res.json({ success: false, meassage: "Invalid wallet address" })
            }

            // Single mandatory combined legal consent
            if (!acceptedTerms) {
                  return res.json({ success: false, meassage: "Please accept the terms to continue" })
            }

            // Ensure the same Metamask wallet is not already used by any patient or clinic
            const existingPatient = await userModel.findOne({ walletAddress })
            const existingClinic = await doctorModel.findOne({ walletAddress })

            if (existingPatient || existingClinic) {
                  return res.json({ success: false, meassage: "Wallet already linked to another account" })
            }

            const salt = await bcrypt.genSalt(10)
            const hashedPassword = await bcrypt.hash(password, salt)

            const userData = {
                  name,
                  email,
                  password: hashedPassword,
                  walletAddress,
                  role: 'patient',
                  phone,
                  gender: gender || 'Not Selected',
                  dob: dob || 'Not Selected',
                  whatsappNumber: whatsappSameAsPhone === 'true' || whatsappSameAsPhone === true ? phone : (whatsappNumber || ''),
                  whatsappSameAsPhone: whatsappSameAsPhone === 'true' || whatsappSameAsPhone === true,
                  consentWhatsApp: consentWhatsApp === 'true' || consentWhatsApp === true,
                  consentSms: consentSms === 'true' || consentSms === true,
                  consentEmail: consentEmail === 'true' || consentEmail === true,
                  acceptedTerms: acceptedTerms === 'true' || acceptedTerms === true
            }

            const newUser = new userModel(userData)
            const user = await newUser.save()
            const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET)
            res.json({ success: true, token })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const loginUser = async (req, res) => {
      try {
            const { email, password, walletAddress } = req.body
            const user = await userModel.findOne({ email })

            if (!user) {
                  return res.json({ success: false, message: "User does not exists" })
            }

            const isMatch = await bcrypt.compare(password, user.password)

            if (!isMatch) {
                  return res.json({ success: false, message: "Invalid Credentials" })
            }

            // Skip wallet checks for dev test account
            const isTestPatient = process.env.TEST_PATIENT_EMAIL && email === process.env.TEST_PATIENT_EMAIL

            if (!isTestPatient) {
                  // Enforce wallet binding for patient access
                  if (!walletAddress || !isValidWalletAddress(walletAddress)) {
                        return res.json({ success: false, message: "Valid wallet address required" })
                  }

                  if (user.walletAddress !== walletAddress) {
                        return res.json({ success: false, message: "Wallet does not match registered wallet" })
                  }
            }

            const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET)
            res.json({ success: true, token })

      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const getProfile = async (req, res) => {
      try {
            const { userId } = req.body
            const userData = await userModel.findById(userId).select('-password');
            res.json({ success: true, userData })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const updateProfile = async (req, res) => {
      try {
            const { userId, name, phone, address, dob, gender } = req.body
            const imageFile = req.file

            if (!name || !phone || !dob || !gender) {
                  return res.json({ success: false, message: "Data Missing" })
            }

            await userModel.findByIdAndUpdate(userId, { name, phone, address: JSON.parse(address), dob, gender })

            if (imageFile) {
                  const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: 'image' })
                  const imageURL = imageUpload.secure_url

                  await userModel.findByIdAndUpdate(userId, { image: imageURL })
            }
            res.json({ success: true, message: "Profile Updated" })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const updateHealthProfile = async (req, res) => {
      try {
            const { userId, healthProfile } = req.body
            if (!userId || !healthProfile) {
                  return res.json({ success: false, message: "Health profile data required" })
            }

            const hp = healthProfile.basicHealthMetrics
            if (!hp || hp.height == null || hp.height === '' || Number(hp.height) <= 0 ||
                hp.weight == null || hp.weight === '' || Number(hp.weight) <= 0 ||
                !hp.bloodGroup || (hp.restingHeartRate != null && hp.restingHeartRate !== '' && isNaN(Number(hp.restingHeartRate)))) {
                  return res.json({ success: false, message: "Basic health metrics required: height (cm), weight (kg), blood group. Resting heart rate optional." })
            }

            const heightM = Number(hp.height) / 100
            const bmi = heightM > 0 ? Math.round((Number(hp.weight) / (heightM * heightM)) * 10) / 10 : null
            const payload = {
                  ...healthProfile,
                  basicHealthMetrics: { ...hp, bmi },
                  completedAt: new Date(),
            }

            await userModel.findByIdAndUpdate(userId, { healthProfile: payload })
            res.json({ success: true, message: "Health profile updated" })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const bookAppointment = async (req, res) => {
      try {
            const { userId, docId, slotDate, slotTime } = req.body
            const docData = await doctorModel.findById(docId).select('-password')

            if (!docData.available) {
                  return res.json({ success: false, message: "Doctor not available" })
            }

            // Check Google Calendar availability if demo calendar is configured
            if (isDemoCalendarConfigured()) {
                  try {
                        const isAvailable = await isSlotAvailable(docId, slotDate, slotTime)
                        if (!isAvailable) {
                              return res.json({ success: false, message: "Slot not available in calendar" })
                        }
                  } catch (calendarError) {
                        console.error('Calendar check failed:', calendarError)
                        // Continue with booking even if calendar check fails
                  }
            }

            let slots_booked = docData.slots_booked
            if (slots_booked[slotDate]) {
                  if (slots_booked[slotDate].includes(slotTime)) {
                        return res.json({ success: false, message: "Slot not available" })
                  } else {
                        slots_booked[slotDate].push(slotTime)
                  }
            } else {
                  slots_booked[slotDate] = []
                  slots_booked[slotDate].push(slotTime)
            }

            const userData = await userModel.findById(userId).select('-password');
            delete docData.slots_booked

            const appointmentData = {
                  userId,
                  docId,
                  userData,
                  docData,
                  amount: docData.fees,
                  slotTime,
                  slotDate,
                  date: Date.now()
            }

            const newAppointment = new appointmentModel(appointmentData)
            await newAppointment.save()
            await doctorModel.findByIdAndUpdate(docId, { slots_booked })
            
            // Create Google Calendar event if demo calendar is configured
            if (isDemoCalendarConfigured()) {
                  try {
                        const eventId = await createCalendarEvent(docId, {
                              ...appointmentData,
                              _id: newAppointment._id
                        })
                        await appointmentModel.findByIdAndUpdate(newAppointment._id, {
                              googleEventId: eventId,
                              syncedToCalendar: true
                        })
                  } catch (calendarError) {
                        console.error('Failed to create calendar event:', calendarError)
                        // Appointment is still booked in DB even if calendar sync fails
                  }
            }
            
            res.json({ success: true, message: "Appointment Booked" })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const listAppointment = async (req, res) => {
      try {
            const { userId } = req.body
            const appointments = await appointmentModel.find({ userId })
            res.json({ success: true, appointments })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

const cancelAppointment = async (req, res) => {
      try {
            const { userId, appointmentId } = req.body;
            const appointmentData = await appointmentModel.findById(appointmentId);
            if (appointmentData.userId.toString() !== userId) {
                  return res.json({ success: false, message: "Unauthorized action" });
            }
            await appointmentModel.findByIdAndUpdate(appointmentId, { cancelled: true });
            const { docId, slotDate, slotTime, googleEventId } = appointmentData;
            const doctorData = await doctorModel.findById(docId);

            let slots_booked = doctorData.slots_booked;
            if (slots_booked[slotDate]) {
                  slots_booked[slotDate] = slots_booked[slotDate].filter(e => e !== slotTime);
                  if (slots_booked[slotDate].length === 0) {
                        delete slots_booked[slotDate];
                  }
            }

            await doctorModel.findByIdAndUpdate(docId, { slots_booked });
            
            // Delete from Google Calendar if synced
            if (googleEventId && doctorData.googleCalendar && doctorData.googleCalendar.connected) {
                  try {
                        await deleteCalendarEvent(docId, googleEventId)
                  } catch (calendarError) {
                        console.error('Failed to delete calendar event:', calendarError)
                  }
            }
            
            res.json({ success: true, message: "Appointment Cancelled" });
      } catch (error) {
            console.log(error);
            res.json({ success: false, message: error.message });
      }
};

const razorpayInstance = new razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
})

const paymentRazorpay = async (req, res) => {
      try {
            const { appointmentId } = req.body
            const appointmentData = await appointmentModel.findById(appointmentId)

            if (!appointmentData || appointmentData.cancelled) {
                  return res.json({ success: true, message: "Appointment cancelled or not found." })
            }

            const options = {
                  amount: appointmentData.amount * 100,
                  currency: process.env.CURRENCY,
                  receipt: appointmentId,
            }

            const order = await razorpayInstance.orders.create(options)
            res.json({ success: true, order })
      } catch (error) {
            console.log(error);
            res.json({ success: false, message: error.message });
      }
}

const verifyRazorpay = async (req, res) => {
      try {
            const { razorpay_order_id } = req.body
            const orderInfo = await razorpayInstance.orders.fetch(razorpay_order_id)

            if (orderInfo.status === 'paid') {
                  await appointmentModel.findByIdAndUpdate(orderInfo.receipt, { payment: true })
                  res.json({ success: true, message: "Payment Successful" })
            } else {
                  res.json({ success: false, message: "Payment failed" })
            }
      } catch (error) {
            console.log(error);
            res.json({ success: false, message: error.message });
      }
}

const recordMobileSensorData = async (req, res) => {
      try {
            const { userId, motion, position, deviceInfo, raw } = req.body

            if (!userId) {
                  return res.json({ success: false, message: 'userId is required' })
            }

            const entry = new mobileSensorModel({
                  userId,
                  motion: motion || null,
                  position: position || null,
                  deviceInfo: deviceInfo || null,
                  raw: raw || null
            })

            await entry.save()
            res.json({ success: true, message: 'Sensor data recorded' })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

// Aggregate user profile + watch sensor data for ML predictions
const getHealthDataForPrediction = async (req, res) => {
      try {
            const { userId } = req.body
            const user = await userModel.findById(userId).select('-password')
            if (!user) return res.json({ success: false, message: 'User not found' })

            const hp = user.healthProfile || {}
            const bhm = hp.basicHealthMetrics || {}
            const mh = hp.medicalHistory || {}
            const ld = hp.lifestyleData || {}

            // Calculate age from dob
            let age = 30
            if (user.dob && user.dob !== 'Not Selected') {
                  const birthDate = new Date(user.dob)
                  const today = new Date()
                  const calculatedAge = Math.floor((today - birthDate) / (365.25 * 24 * 60 * 60 * 1000))
                  if (calculatedAge >= 1 && calculatedAge <= 120) age = calculatedAge
            }

            // Gender
            let gender = 'Not specified'
            let sex = 'Female'
            if (user.gender && user.gender.toLowerCase().includes('male') && !user.gender.toLowerCase().includes('female')) {
                  gender = 'Male'
                  sex = 'Male'
            } else if (user.gender && user.gender.toLowerCase().includes('female')) {
                  gender = 'Female'
                  sex = 'Female'
            }

            // Watch data - latest BP and heart rate
            const [latestBp, latestHr, latestStress] = await Promise.all([
                  WatchBloodPressure.findOne({ userId }).sort({ timestamp: -1 }).lean(),
                  WatchHeartRate.findOne({ userId }).sort({ timestamp: -1 }).lean(),
                  WatchStressLevel.findOne({ userId }).sort({ timestamp: -1 }).lean(),
            ])

            const systolicBP = latestBp?.systolic || bhm.bloodPressureSystolic || 120
            const diastolicBP = latestBp?.diastolic || bhm.bloodPressureDiastolic || 80
            const heartRate = latestHr?.bpm || bhm.restingHeartRate || 72
            const stressLevel = latestStress?.stressLevel || ld.stressLevel || 5

            // Extract conditions from medical history
            const diseases = (mh.existingDiseases || []).map(d => d.toLowerCase())
            const hasDiabetes = diseases.some(d => d.includes('diabetes') || d.includes('diabetic'))
            const hasHeartProblems = diseases.some(d => d.includes('heart') || d.includes('cardiac') || d.includes('cardiovascular'))
            const hasFamilyDiabetes = mh.familyMedicalHistory ?
                  (mh.familyMedicalHistory.toLowerCase().includes('diabetes') || mh.familyMedicalHistory.toLowerCase().includes('diabetic')) : false
            const hasFamilyHeart = mh.familyMedicalHistory ?
                  (mh.familyMedicalHistory.toLowerCase().includes('heart') || mh.familyMedicalHistory.toLowerCase().includes('cardiac')) : false

            // Lifestyle
            const isSmoker = ld.smokingStatus && (ld.smokingStatus.toLowerCase().includes('current') || ld.smokingStatus.toLowerCase().includes('yes'))
            const drinksAlcohol = ld.alcoholConsumption && !ld.alcoholConsumption.toLowerCase().includes('none') && !ld.alcoholConsumption.toLowerCase().includes('no') && ld.alcoholConsumption !== ''
            const usesMeds = mh.currentMedications && mh.currentMedications.trim() !== ''

            // BMI
            let bmi = bhm.bmi || 25
            if (bhm.height && bhm.weight) {
                  const heightM = bhm.height / 100
                  bmi = Math.round((bhm.weight / (heightM * heightM)) * 10) / 10
            }

            // Simulate glucose from a realistic range based on risk factors
            // (In prod this would come from a glucometer device)
            let glucose = 100
            if (hasDiabetes) glucose = 140 + Math.floor(Math.random() * 60)
            else if (hasFamilyDiabetes || bmi > 30) glucose = 110 + Math.floor(Math.random() * 40)
            else glucose = 80 + Math.floor(Math.random() * 30)

            // Pregnancies (only for females, estimate from women health profile)
            let pregnancies = 0
            if (sex === 'Female') {
                  const wh = hp.womenHealth || {}
                  if (wh.pregnancyStatus && wh.pregnancyStatus.toLowerCase().includes('yes')) pregnancies = 1
            }

            res.json({
                  success: true,
                  data: {
                        // Common
                        age,
                        gender,
                        sex,
                        height: bhm.height || 170,
                        weight: bhm.weight || 70,
                        bmi,
                        // Vitals from watch
                        systolicBP,
                        diastolicBP,
                        heartRate,
                        stressLevel,
                        // Glucose (simulated or from glucometer)
                        glucose,
                        // Lab values (defaults if not available)
                        cholesterol: bhm.cholesterol || 200,
                        triglycerides: bhm.triglycerides || 150,
                        // Medical
                        hasDiabetes,
                        hasHeartProblems,
                        hasFamilyDiabetes,
                        hasFamilyHeartDisease: hasFamilyHeart,
                        pregnancies,
                        // Lifestyle
                        isSmoker: !!isSmoker,
                        drinksAlcohol: !!drinksAlcohol,
                        usesMedications: !!usesMeds,
                        obesity: bmi >= 30,
                        sleepHours: ld.sleepDurationHours || 7,
                        exerciseLevel: ld.physicalActivityLevel || 'Moderate',
                        sedentaryHours: ld.screenTimeHours || 6,
                        dietType: ld.dietType || 'Average',
                        // Data source info
                        dataSource: {
                              bp: latestBp ? 'watch' : (bhm.bloodPressureSystolic ? 'profile' : 'default'),
                              heartRate: latestHr ? 'watch' : (bhm.restingHeartRate ? 'profile' : 'default'),
                              stress: latestStress ? 'watch' : (ld.stressLevel ? 'profile' : 'default'),
                              bpTimestamp: latestBp?.timestamp || null,
                              hrTimestamp: latestHr?.timestamp || null,
                        },
                        userName: user.name,
                  }
            })
      } catch (error) {
            console.log(error)
            res.json({ success: false, message: error.message })
      }
}

export {
      registerUser,
      loginUser,
      getProfile,
      updateProfile,
      updateHealthProfile,
      bookAppointment,
      listAppointment,
      cancelAppointment,
      paymentRazorpay,
      verifyRazorpay,
      recordMobileSensorData,
      getHealthDataForPrediction
}
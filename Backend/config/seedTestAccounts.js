import bcrypt from 'bcrypt'
import userModel from '../models/userModel.js'
import doctorModel from '../models/doctorModel.js'

/**
 * Seed dev-only test patient and test clinic so teams can login
 * without MetaMask on any PC.
 *
 * Credentials come from .env — if the env vars are missing the
 * function silently skips (production safety).
 */
const seedTestAccounts = async () => {
      const patientEmail = process.env.TEST_PATIENT_EMAIL
      const patientPass = process.env.TEST_PATIENT_PASSWORD
      const clinicEmail = process.env.TEST_CLINIC_EMAIL
      const clinicPass = process.env.TEST_CLINIC_PASSWORD

      if (!patientEmail || !patientPass || !clinicEmail || !clinicPass) {
            console.log('[seed] Test account env vars not set — skipping seed.')
            return
      }

      const salt = await bcrypt.genSalt(10)

      // ── Test Patient ──
      const existingPatient = await userModel.findOne({ email: patientEmail })
      if (!existingPatient) {
            const hashedPass = await bcrypt.hash(patientPass, salt)
            await userModel.create({
                  name: 'Test Patient',
                  email: patientEmail,
                  password: hashedPass,
                  phone: '9999999999',
                  walletAddress: '0x0000000000000000000000000000000000000001',
                  role: 'patient',
                  gender: 'Not Selected',
                  dob: 'Not Selected',
                  acceptedTerms: true,
            })
            console.log('[seed] ✔ Test patient created:', patientEmail)
      } else {
            console.log('[seed] Test patient already exists:', patientEmail)
      }

      // ── Test Clinic ──
      const existingClinic = await doctorModel.findOne({ email: clinicEmail })
      if (!existingClinic) {
            const hashedPass = await bcrypt.hash(clinicPass, salt)
            await doctorModel.create({
                  name: 'Dr. Test Doctor',
                  clinicName: 'Test Clinic',
                  email: clinicEmail,
                  password: hashedPass,
                  walletAddress: '0x0000000000000000000000000000000000000002',
                  image: 'https://via.placeholder.com/150?text=TestClinic',
                  speciality: 'General physician',
                  degree: 'MBBS',
                  experience: '3',
                  about: 'This is a test clinic for development purposes.',
                  fees: 0,
                  address: { line1: 'Test Address Line 1', line2: '' },
                  date: Date.now(),
                  isClinic: true,
                  verificationStatus: 'approved',
                  available: true,
            })
            console.log('[seed] ✔ Test clinic created:', clinicEmail)
      } else {
            console.log('[seed] Test clinic already exists:', clinicEmail)
      }
}

export default seedTestAccounts

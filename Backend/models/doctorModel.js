import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema({
      // Core identity for the clinic / doctor
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      password: { type: String, required: true },

      // Web3 identity: unique Metamask wallet mapped to this clinic
      walletAddress: { type: String, required: true, unique: true },

      // Optional clinic name to distinguish from doctor name
      clinicName: { type: String },

      // Distinguish between legacy doctor records and new clinic onboardings
      isClinic: { type: Boolean, default: false },

      image: { type: String, required: true },
      speciality: { type: String, required: true },
      degree: { type: String, required: true },
      experience: { type: String, required: true },
      about: { type: String, required: true },
      available: { type: Boolean, default: true },
      fees: { type: Number, required: true },
      address: { type: Object, required: true },
      date: { type: Number, required: true },
      slots_booked: { type: Object, default: {} },

      // Verification workflow for clinic onboarding
      verificationStatus: {
            type: String,
            enum: ['pending', 'approved', 'rejected'],
            default: 'pending'
      },
      verificationNotes: { type: String },
      documents: {
            doctorLicenseUrl: { type: String },
            clinicLicenseUrl: { type: String }
      },

      // Google Calendar Integration
      googleCalendar: {
            connected: { type: Boolean, default: false },
            accessToken: { type: String },
            refreshToken: { type: String },
            expiryDate: { type: Number },
            calendarId: { type: String, default: 'primary' },
            timeZone: { type: String, default: 'America/New_York' }
      }
}, { minimize: false })

const doctorModel = mongoose.models.doctor || mongoose.model('doctor', doctorSchema)

export default doctorModel
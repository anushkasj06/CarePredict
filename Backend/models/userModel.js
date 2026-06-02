import mongoose from "mongoose";

const basicHealthMetricsSchema = new mongoose.Schema({
  height: { type: Number, default: null },
  weight: { type: Number, default: null },
  bmi: { type: Number, default: null },
  bloodGroup: { type: String, default: '' },
  restingHeartRate: { type: Number, default: null },
  bloodPressureSystolic: { type: Number, default: null },
  bloodPressureDiastolic: { type: Number, default: null },
  oxygenLevel: { type: Number, default: null },
}, { _id: false });

const medicalHistorySchema = new mongoose.Schema({
  existingDiseases: [{ type: String }],
  othersDisease: { type: String, default: '' },
  pastSurgeries: { type: String, default: '' },
  familyMedicalHistory: { type: String, default: '' },
  allergies: { type: String, default: '' },
  currentMedications: { type: String, default: '' },
  chronicConditions: { type: String, default: '' },
}, { _id: false });

const lifestyleDataSchema = new mongoose.Schema({
  smokingStatus: { type: String, default: '' },
  alcoholConsumption: { type: String, default: '' },
  sleepDurationHours: { type: Number, default: null },
  stressLevel: { type: Number, default: null },
  physicalActivityLevel: { type: String, default: '' },
  dietType: { type: String, default: '' },
  dailyWaterIntakeLiters: { type: Number, default: null },
  screenTimeHours: { type: Number, default: null },
  workType: { type: String, default: '' },
}, { _id: false });

const womenHealthSchema = new mongoose.Schema({
  menstrualCycleRegularity: { type: String, default: '' },
  lastPeriodDate: { type: String, default: '' },
  pregnancyStatus: { type: String, default: '' },
  pcosHormonalIssues: { type: String, default: '' },
  menopauseStatus: { type: String, default: '' },
}, { _id: false });

const mentalHealthSchema = new mongoose.Schema({
  moodRating: { type: Number, default: null },
  anxietyLevel: { type: String, default: '' },
  depressionScreeningScore: { type: Number, default: null },
  stressSources: { type: String, default: '' },
  therapyHistory: { type: String, default: '' },
}, { _id: false });

const deviceIntegrationSchema = new mongoose.Schema({
  deviceType: { type: String, default: '' },
  autoSyncPermission: { type: Boolean, default: false },
  permissions: {
    heartRate: { type: Boolean, default: false },
    sleep: { type: Boolean, default: false },
    steps: { type: Boolean, default: false },
    calories: { type: Boolean, default: false },
    spO2: { type: Boolean, default: false },
  },
}, { _id: false });

const healthProfileSchema = new mongoose.Schema({
  basicHealthMetrics: { type: basicHealthMetricsSchema, default: () => ({}) },
  medicalHistory: { type: medicalHistorySchema, default: () => ({}) },
  lifestyleData: { type: lifestyleDataSchema, default: () => ({}) },
  womenHealth: { type: womenHealthSchema, default: () => ({}) },
  mentalHealth: { type: mentalHealthSchema, default: () => ({}) },
  deviceIntegration: { type: deviceIntegrationSchema, default: () => ({}) },
  sectionsEnabled: {
    medicalHistory: { type: Boolean, default: false },
    lifestyle: { type: Boolean, default: false },
    womenHealth: { type: Boolean, default: false },
    mentalHealth: { type: Boolean, default: false },
    deviceIntegration: { type: Boolean, default: false },
  },
  completedAt: { type: Date, default: null },
}, { _id: false });

const userSchema = new mongoose.Schema({
      // Core identity
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      password: { type: String, required: true },

      // Primary mobile number (used for OTP / communication)
      phone: { type: String, default: '0000000000' },

      // Web3 identity: each patient is mapped to a unique Metamask wallet
      walletAddress: { type: String, required: true, unique: true },

      // Role for future extension (currently only "patient" uses this model)
      role: { type: String, enum: ['patient'], default: 'patient' },
      image: { type: String, default: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAADwCAYAAAA+VemSAAAACXBIWXMAABCcAAAQnAEmzTo0AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAA5uSURBVHgB7d0JchvHFcbxN+C+iaQolmzFsaWqHMA5QXID+wZJTmDnBLZu4BvER4hvYJ/AvoHlimPZRUngvoAg4PkwGJOiuGCd6df9/1UhoJZYJIBvXndPL5ndofljd8NW7bP8y79bZk+tmz8ATFdmu3nWfuiYfdNo2383389e3P5Xb9B82X1qs/YfU3AB1Cuzr+3cnt8U5Mb132i+7n5mc/a9EV4gDF37Z15Qv3/9a/fz63/0VgXOw/uFdexLAxCqLze3s+flL/4IcK/yduwrAxC0zoX9e+u9rJfVXoB7fV41m7u2YQBCt2tt+6v6xEUfeM6+ILyAGxv9QWbL+iPOPxoAX2Zts9GZtU8NgDudln3eyNvQnxgAd/Lw/k194I8NgD+ZPc2aO92uAXCpYQDcIsCAYwQYcIwAA44RYMAxAgw4RoABxwgw4BgBBhwjwIBjBBhwjAADjhFgwDECDDhGgAHHCDDgGAEGHCPAgGMEGHCMAAOOEWDAMQIMOEaAAccIMOAYAQYcI8CAYwQYcIwAA44RYMAxAgw4RoABxwgw4BgBBhwjwIBjBBhwjAADjhFgwDECDDhGgAHHCDDgGAEGHCPAgGMEGHCMAAOOEWDAMQIMOEaAAccIMOAYAQYcI8CAYwQYcIwAA44RYMAxAgw4RoABxwgw4BgBBhwjwIBjBBhwjAADjhFgwDECDDjWsMxeGACPdhvWJcCAUz80OmbfGQB3Ohf2TdZsdjesbU0D4EvbnjU2N7Pd/MtvDYAfmX29+X72ohiFbtu/8v/dNQAe7Nq5PdcXvQAryfnTcwPgwfN+Zi/vA29uZ18ZIQbC1snDW2S1J7v+582d7uf50xf5Y8MAhEJd3LfCK9lNf7P5svu0M2NfNjL7hwGo27capyqbzVdld/2/FGSbtU/zLz/JHx8bVRmYPs2OLCZYfWeH9tXms+zWAebfASz7TK2tFnyYAAAAAElFTkSuQmCC" },
      address: { type: Object, default: { line1: '', line2: '' } },
      gender: { type: String, default: 'Not Selected' },
      dob: { type: String, default: "Not Selected" },

      // Communication preferences
      whatsappNumber: { type: String, default: '' },
      whatsappSameAsPhone: { type: Boolean, default: true },
      consentWhatsApp: { type: Boolean, default: false },
      consentSms: { type: Boolean, default: false },
      consentEmail: { type: Boolean, default: false },

      // Legal & compliance
      acceptedTerms: { type: Boolean, default: false },
      acceptedPrivacy: { type: Boolean, default: false },
      acceptedMedicalDisclaimer: { type: Boolean, default: false },
      consentDataUsage: { type: Boolean, default: false },
      consentEmergencyDataSharing: { type: Boolean, default: false },

      // Health profile (My Profile completion)
      healthProfile: { type: healthProfileSchema, default: () => ({}) },
})

const userModel = mongoose.models.user || mongoose.model('user', userSchema)

export default userModel
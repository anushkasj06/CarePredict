import { useContext, useState, useEffect, useMemo } from "react"
import { AppContext } from "../context/AppContext"
import axios from "axios"
import { toast } from "react-toastify"
import {
  Camera, Save, Edit3, Mail, Phone, MapPin, Calendar, User, Shield,
  Activity, Heart, Utensils, Smartphone, Brain, ChevronDown, ChevronUp
} from "lucide-react"

const DISEASE_OPTIONS = ["Diabetes", "Hypertension", "Thyroid", "PCOS", "Asthma", "Heart Disease", "Kidney Issues", "Others"]
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
const WORK_TYPES = ["Desk Job", "Physical Job", "Student"]
const DIET_TYPES = ["Vegetarian", "Non-veg", "Vegan", "Mixed"]
const DEVICE_TYPES = ["Apple Watch", "Fitbit", "Samsung", "Garmin", "Others"]
const SMOKING_OPTIONS = ["Never", "Former", "Occasional", "Regular"]

const defaultHealthProfile = () => ({
  basicHealthMetrics: {
    height: null,
    weight: null,
    bmi: null,
    bloodGroup: "",
    restingHeartRate: null,
    bloodPressureSystolic: null,
    bloodPressureDiastolic: null,
    oxygenLevel: null,
  },
  medicalHistory: {
    existingDiseases: [],
    othersDisease: "",
    pastSurgeries: "",
    familyMedicalHistory: "",
    allergies: "",
    currentMedications: "",
    chronicConditions: "",
  },
  lifestyleData: {
    smokingStatus: "",
    alcoholConsumption: "",
    sleepDurationHours: null,
    stressLevel: null,
    physicalActivityLevel: "",
    dietType: "",
    dailyWaterIntakeLiters: null,
    screenTimeHours: null,
    workType: "",
  },
  womenHealth: {
    menstrualCycleRegularity: "",
    lastPeriodDate: "",
    pregnancyStatus: "",
    pcosHormonalIssues: "",
    menopauseStatus: "",
  },
  mentalHealth: {
    moodRating: null,
    anxietyLevel: "",
    depressionScreeningScore: null,
    stressSources: "",
    therapyHistory: "",
  },
  deviceIntegration: {
    deviceType: "",
    autoSyncPermission: false,
    permissions: { heartRate: false, sleep: false, steps: false, calories: false, spO2: false },
  },
  sectionsEnabled: {
    medicalHistory: false,
    lifestyle: false,
    womenHealth: false,
    mentalHealth: false,
    deviceIntegration: false,
  },
})

const MyProfile = () => {
  const { userData, setUserData, token, backendUrl, loadUserProfileData } = useContext(AppContext)
  const [isEdit, setIsEdit] = useState(false)
  const [isHealthEdit, setIsHealthEdit] = useState(false)
  const [image, setImage] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [healthLoading, setHealthLoading] = useState(false)
  const [healthProfile, setHealthProfile] = useState(defaultHealthProfile)
  const [openSections, setOpenSections] = useState({ A: true, B: true, C: true, D: true, E: true, F: true })

  const isFemale = userData?.gender === "Female"

  useEffect(() => {
    if (userData?.healthProfile && typeof userData.healthProfile === "object") {
      const merged = {
        ...defaultHealthProfile(),
        ...userData.healthProfile,
        basicHealthMetrics: { ...defaultHealthProfile().basicHealthMetrics, ...(userData.healthProfile.basicHealthMetrics || {}) },
        medicalHistory: { ...defaultHealthProfile().medicalHistory, ...(userData.healthProfile.medicalHistory || {}) },
        lifestyleData: { ...defaultHealthProfile().lifestyleData, ...(userData.healthProfile.lifestyleData || {}) },
        womenHealth: { ...defaultHealthProfile().womenHealth, ...(userData.healthProfile.womenHealth || {}) },
        mentalHealth: { ...defaultHealthProfile().mentalHealth, ...(userData.healthProfile.mentalHealth || {}) },
        deviceIntegration: {
          ...defaultHealthProfile().deviceIntegration,
          ...(userData.healthProfile.deviceIntegration || {}),
          permissions: { ...defaultHealthProfile().deviceIntegration.permissions, ...(userData.healthProfile.deviceIntegration?.permissions || {}) },
        },
        sectionsEnabled: { ...defaultHealthProfile().sectionsEnabled, ...(userData.healthProfile.sectionsEnabled || {}) },
      }
      setHealthProfile(merged)
    }
  }, [userData?.healthProfile])

  const bmi = useMemo(() => {
    const h = healthProfile.basicHealthMetrics?.height
    const w = healthProfile.basicHealthMetrics?.weight
    if (h && w && Number(h) > 0) {
      const m = Number(h) / 100
      return Math.round((Number(w) / (m * m)) * 10) / 10
    }
    return null
  }, [healthProfile.basicHealthMetrics?.height, healthProfile.basicHealthMetrics?.weight])

  const updateUserProfileData = async () => {
    try {
      setIsLoading(true)
      const formData = new FormData()
      formData.append("name", userData.name)
      formData.append("phone", userData.phone)
      formData.append("address", JSON.stringify(userData.address))
      formData.append("gender", userData.gender)
      formData.append("dob", userData.dob)
      if (image) formData.append("image", image)

      const { data } = await axios.post(`${backendUrl}/api/user/update-profile`, formData, {
        headers: { utoken: token },
      })

      if (data.success) {
        toast.success(data.message)
        await loadUserProfileData()
        setIsEdit(false)
        setImage(null)
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message)
    } finally {
      setIsLoading(false)
    }
  }

  const updateHealthProfileData = async () => {
    const hp = healthProfile.basicHealthMetrics
    if (!hp?.height || !hp?.weight || !hp?.bloodGroup) {
      toast.error("Please fill compulsory fields: Height, Weight, Blood Group")
      return
    }
    try {
      setHealthLoading(true)
      const payload = {
        ...healthProfile,
        basicHealthMetrics: { ...hp, bmi },
      }
      const { data } = await axios.post(`${backendUrl}/api/user/update-health-profile`, { healthProfile: payload }, {
        headers: { utoken: token, "Content-Type": "application/json" },
      })
      if (data.success) {
        toast.success(data.message)
        setUserData((prev) => (prev ? { ...prev, healthProfile: payload } : prev))
        await loadUserProfileData()
        setIsHealthEdit(false)
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message)
    } finally {
      setHealthLoading(false)
    }
  }

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const toggleDisease = (d) => {
    setHealthProfile((prev) => ({
      ...prev,
      medicalHistory: {
        ...prev.medicalHistory,
        existingDiseases: prev.medicalHistory.existingDiseases.includes(d)
          ? prev.medicalHistory.existingDiseases.filter((x) => x !== d)
          : [...prev.medicalHistory.existingDiseases, d],
      },
    }))
  }

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  if (!userData) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="animate-pulse">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
            <div className="flex items-center space-x-6 mb-8">
              <div className="w-32 h-32 bg-gray-200 rounded-2xl"></div>
              <div className="space-y-3">
                <div className="h-8 bg-gray-200 rounded w-48"></div>
                <div className="h-4 bg-gray-200 rounded w-32"></div>
              </div>
            </div>
            <div className="space-y-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="grid grid-cols-3 gap-4">
                  <div className="h-4 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded col-span-2"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 my-16">
      {/* Basic Profile Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
        <div className="bg-gradient-to-r from-primary to-blue-600 px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Shield className="w-6 h-6 text-white" />
              <h1 className="text-2xl font-bold text-white">My Profile</h1>
            </div>
            {!isEdit && (
              <button
                onClick={() => setIsEdit(true)}
                className="flex items-center space-x-2 bg-white/20 backdrop-blur-sm text-white px-4 py-2 rounded-lg font-medium hover:bg-white/30 transition-colors duration-200"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Profile</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-8">
          <div className="flex flex-col sm:flex-row items-start space-y-6 sm:space-y-0 sm:space-x-8 mb-8">
            <div className="relative">
              {isEdit ? (
                <label htmlFor="image" className="cursor-pointer group">
                  <div className="relative">
                    <img
                      className="w-32 h-32 rounded-2xl object-cover shadow-lg group-hover:opacity-75 transition-opacity duration-200"
                      src={image ? URL.createObjectURL(image) : userData.image}
                      alt="Profile"
                    />
                    <div className="absolute inset-0 bg-black/40 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
                      <Camera className="w-8 h-8 text-white" />
                    </div>
                  </div>
                  <input onChange={(e) => setImage(e.target.files[0])} type="file" id="image" hidden accept="image/*" />
                </label>
              ) : (
                <img
                  className="w-32 h-32 rounded-2xl object-cover shadow-lg"
                  src={userData.image || "/placeholder.svg"}
                  alt="Profile"
                />
              )}
            </div>

            <div className="flex-1 space-y-4">
              {isEdit ? (
                <input
                  className="text-3xl font-bold text-gray-900 bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 w-full max-w-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  type="text"
                  value={userData.name}
                  onChange={(e) => setUserData((prev) => ({ ...prev, name: e.target.value }))}
                />
              ) : (
                <h2 className="text-3xl font-bold text-gray-900">{userData.name}</h2>
              )}
              <div className="flex items-center space-x-2 text-gray-600">
                <Mail className="w-4 h-4" />
                <span>{userData.email}</span>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
                  <Phone className="w-5 h-5 text-primary" />
                  <span>Contact Information</span>
                </h3>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4 items-center">
                    <label className="text-sm font-medium text-gray-700">Phone:</label>
                    {isEdit ? (
                      <input
                        className="col-span-2 bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        type="text"
                        value={userData.phone}
                        onChange={(e) => setUserData((prev) => ({ ...prev, phone: e.target.value }))}
                      />
                    ) : (
                      <div className="col-span-2 flex items-center space-x-2">
                        <Phone className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-900">{userData.phone}</span>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-gray-700 pt-2">Address:</label>
                    {isEdit ? (
                      <div className="col-span-2 space-y-2">
                        <input
                          className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                          type="text"
                          placeholder="Address Line 1"
                          value={userData.address?.line1 || ""}
                          onChange={(e) =>
                            setUserData((prev) => ({ ...prev, address: { ...prev.address, line1: e.target.value } }))
                          }
                        />
                        <input
                          className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                          type="text"
                          placeholder="Address Line 2"
                          value={userData.address?.line2 || ""}
                          onChange={(e) =>
                            setUserData((prev) => ({ ...prev, address: { ...prev.address, line2: e.target.value } }))
                          }
                        />
                      </div>
                    ) : (
                      <div className="col-span-2 flex items-start space-x-2">
                        <MapPin className="w-4 h-4 text-gray-400 mt-1" />
                        <div className="text-gray-900">
                          <div>{userData.address?.line1 || "—"}</div>
                          {userData.address?.line2 && <div>{userData.address.line2}</div>}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
                  <User className="w-5 h-5 text-primary" />
                  <span>Personal Information</span>
                </h3>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4 items-center">
                    <label className="text-sm font-medium text-gray-700">Gender:</label>
                    {isEdit ? (
                      <select
                        className="col-span-2 bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        onChange={(e) => setUserData((prev) => ({ ...prev, gender: e.target.value }))}
                        value={userData.gender}
                      >
                        <option value="">Select Gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    ) : (
                      <span className="col-span-2 text-gray-900">{userData.gender || "Not specified"}</span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-4 items-center">
                    <label className="text-sm font-medium text-gray-700">Birthday:</label>
                    {isEdit ? (
                      <input
                        className="col-span-2 bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        type="date"
                        onChange={(e) => setUserData((prev) => ({ ...prev, dob: e.target.value }))}
                        value={userData.dob && userData.dob !== "Not Selected" && /^\d{4}-\d{2}-\d{2}$/.test(userData.dob) ? userData.dob : ""}
                      />
                    ) : (
                      <div className="col-span-2 flex items-center space-x-2">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-900">{userData.dob || "Not specified"}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {isEdit && (
            <div className="border-t border-gray-200 pt-8 mt-8 flex flex-col sm:flex-row gap-4 sm:justify-end">
              <button
                onClick={() => { setIsEdit(false); setImage(null) }}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors duration-200"
              >
                Cancel
              </button>
              <button
                onClick={updateUserProfileData}
                disabled={isLoading}
                className="flex items-center justify-center space-x-2 bg-gradient-to-r from-primary to-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:from-blue-600 hover:to-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Health Profile Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-primary to-blue-600 px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Heart className="w-6 h-6 text-white" />
              <h1 className="text-2xl font-bold text-white">Health Profile</h1>
            </div>
            {!isHealthEdit && (
              <button
                onClick={() => setIsHealthEdit(true)}
                className="flex items-center space-x-2 bg-white/20 backdrop-blur-sm text-white px-4 py-2 rounded-lg font-medium hover:bg-white/30 transition-colors duration-200"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Health Profile</span>
              </button>
            )}
          </div>
          <p className="text-white/90 text-sm mt-2">Complete basic metrics (required). Enable other sections as needed.</p>
        </div>

        <div className="p-8 space-y-6">
          {/* A. Basic Health Metrics - Always visible, compulsory */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("A")}
              className="w-full flex items-center justify-between px-5 py-4 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              <span className="flex items-center gap-2 font-semibold text-gray-900">
                <Activity className="w-5 h-5 text-primary" />
                A. Basic Health Metrics <span className="text-red-500 text-sm font-normal">(Required)</span>
              </span>
              {openSections.A ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
            {openSections.A && (
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Height (cm) *</label>
                  <input
                    type="number"
                    min="50"
                    max="250"
                    className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary"
                    value={healthProfile.basicHealthMetrics?.height ?? ""}
                    onChange={(e) =>
                      setHealthProfile((prev) => ({
                        ...prev,
                        basicHealthMetrics: { ...prev.basicHealthMetrics, height: e.target.value ? Number(e.target.value) : null },
                      }))
                    }
                    readOnly={!isHealthEdit}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Weight (kg) *</label>
                  <input
                    type="number"
                    min="20"
                    max="300"
                    className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary"
                    value={healthProfile.basicHealthMetrics?.weight ?? ""}
                    onChange={(e) =>
                      setHealthProfile((prev) => ({
                        ...prev,
                        basicHealthMetrics: { ...prev.basicHealthMetrics, weight: e.target.value ? Number(e.target.value) : null },
                      }))
                    }
                    readOnly={!isHealthEdit}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">BMI</label>
                  <input type="text" className="w-full bg-gray-100 border border-gray-200 rounded-lg px-3 py-2" value={bmi != null ? bmi : "Auto"} readOnly />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group *</label>
                  <select
                    className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary"
                    value={healthProfile.basicHealthMetrics?.bloodGroup ?? ""}
                    onChange={(e) =>
                      setHealthProfile((prev) => ({
                        ...prev,
                        basicHealthMetrics: { ...prev.basicHealthMetrics, bloodGroup: e.target.value },
                      }))
                    }
                    disabled={!isHealthEdit}
                  >
                    <option value="">Select</option>
                    {BLOOD_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Resting Heart Rate (bpm)</label>
                  <input
                    type="number"
                    min="30"
                    max="200"
                    className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary"
                    value={healthProfile.basicHealthMetrics?.restingHeartRate ?? ""}
                    onChange={(e) =>
                      setHealthProfile((prev) => ({
                        ...prev,
                        basicHealthMetrics: { ...prev.basicHealthMetrics, restingHeartRate: e.target.value ? Number(e.target.value) : null },
                      }))
                    }
                    readOnly={!isHealthEdit}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Blood Pressure (optional)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder="Systolic"
                      className="flex-1 bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary"
                      value={healthProfile.basicHealthMetrics?.bloodPressureSystolic ?? ""}
                      onChange={(e) =>
                        setHealthProfile((prev) => ({
                          ...prev,
                          basicHealthMetrics: { ...prev.basicHealthMetrics, bloodPressureSystolic: e.target.value ? Number(e.target.value) : null },
                        }))
                      }
                      readOnly={!isHealthEdit}
                    />
                    <span className="self-center text-gray-500">/</span>
                    <input
                      type="number"
                      placeholder="Diastolic"
                      className="flex-1 bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary"
                      value={healthProfile.basicHealthMetrics?.bloodPressureDiastolic ?? ""}
                      onChange={(e) =>
                        setHealthProfile((prev) => ({
                          ...prev,
                          basicHealthMetrics: { ...prev.basicHealthMetrics, bloodPressureDiastolic: e.target.value ? Number(e.target.value) : null },
                        }))
                      }
                      readOnly={!isHealthEdit}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Oxygen Level % (optional)</label>
                  <input
                    type="number"
                    min="80"
                    max="100"
                    className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary"
                    value={healthProfile.basicHealthMetrics?.oxygenLevel ?? ""}
                    onChange={(e) =>
                      setHealthProfile((prev) => ({
                        ...prev,
                        basicHealthMetrics: { ...prev.basicHealthMetrics, oxygenLevel: e.target.value ? Number(e.target.value) : null },
                      }))
                    }
                    readOnly={!isHealthEdit}
                  />
                </div>
              </div>
            )}
          </div>

          {/* B. Medical History - Toggle */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("B")}
              className="w-full flex items-center justify-between px-5 py-4 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              <span className="flex items-center gap-2 font-semibold text-gray-900">
                <Activity className="w-5 h-5 text-primary" />
                B. Medical History
              </span>
              {openSections.B ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
            {openSections.B && (
              <div className="p-5 space-y-4">
                {isHealthEdit && (
                  <div className="flex items-center gap-2">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={healthProfile.sectionsEnabled?.medicalHistory ?? false}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            sectionsEnabled: { ...prev.sectionsEnabled, medicalHistory: e.target.checked },
                          }))
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      <span className="ml-2 text-sm font-medium text-gray-700">Enable this section</span>
                    </label>
                  </div>
                )}
                {(healthProfile.sectionsEnabled?.medicalHistory || !isHealthEdit) && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Existing Diseases (multi-select)</label>
                      <div className="flex flex-wrap gap-2">
                        {DISEASE_OPTIONS.map((d) => (
                          <label key={d} className="inline-flex items-center">
                            <input
                              type="checkbox"
                              checked={healthProfile.medicalHistory?.existingDiseases?.includes(d) ?? false}
                              onChange={() => toggleDisease(d)}
                              disabled={!isHealthEdit}
                              className="rounded border-gray-300 text-primary focus:ring-primary"
                            />
                            <span className="ml-1 text-sm">{d}</span>
                          </label>
                        ))}
                      </div>
                      {healthProfile.medicalHistory?.existingDiseases?.includes("Others") && (
                        <input
                          type="text"
                          placeholder="Specify others"
                          className="mt-2 w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                          value={healthProfile.medicalHistory?.othersDisease ?? ""}
                          onChange={(e) =>
                            setHealthProfile((prev) => ({
                              ...prev,
                              medicalHistory: { ...prev.medicalHistory, othersDisease: e.target.value },
                            }))
                          }
                          readOnly={!isHealthEdit}
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Past Surgeries</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.medicalHistory?.pastSurgeries ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            medicalHistory: { ...prev.medicalHistory, pastSurgeries: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Family Medical History</label>
                      <textarea
                        rows={2}
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.medicalHistory?.familyMedicalHistory ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            medicalHistory: { ...prev.medicalHistory, familyMedicalHistory: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Allergies</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.medicalHistory?.allergies ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            medicalHistory: { ...prev.medicalHistory, allergies: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Current Medications</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.medicalHistory?.currentMedications ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            medicalHistory: { ...prev.medicalHistory, currentMedications: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Chronic Conditions</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.medicalHistory?.chronicConditions ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            medicalHistory: { ...prev.medicalHistory, chronicConditions: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* C. Lifestyle Data - Toggle */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("C")}
              className="w-full flex items-center justify-between px-5 py-4 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              <span className="flex items-center gap-2 font-semibold text-gray-900">
                <Utensils className="w-5 h-5 text-primary" />
                C. Lifestyle Data
              </span>
              {openSections.C ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
            {openSections.C && (
              <div className="p-5 space-y-4">
                {isHealthEdit && (
                  <div className="flex items-center gap-2">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={healthProfile.sectionsEnabled?.lifestyle ?? false}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            sectionsEnabled: { ...prev.sectionsEnabled, lifestyle: e.target.checked },
                          }))
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      <span className="ml-2 text-sm font-medium text-gray-700">Enable this section</span>
                    </label>
                  </div>
                )}
                {(healthProfile.sectionsEnabled?.lifestyle || !isHealthEdit) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Smoking Status</label>
                      <select
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.lifestyleData?.smokingStatus ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, smokingStatus: e.target.value },
                          }))
                        }
                        disabled={!isHealthEdit}
                      >
                        <option value="">Select</option>
                        {SMOKING_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Alcohol Consumption</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.lifestyleData?.alcoholConsumption ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, alcoholConsumption: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Sleep (avg hours)</label>
                      <input
                        type="number"
                        min="0"
                        max="24"
                        step="0.5"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.lifestyleData?.sleepDurationHours ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, sleepDurationHours: e.target.value ? Number(e.target.value) : null },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Stress Level (1-10)</label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.lifestyleData?.stressLevel ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, stressLevel: e.target.value ? Number(e.target.value) : null },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Physical Activity Level</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        placeholder="e.g. Sedentary, Light, Moderate, Active"
                        value={healthProfile.lifestyleData?.physicalActivityLevel ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, physicalActivityLevel: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Diet Type</label>
                      <select
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.lifestyleData?.dietType ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, dietType: e.target.value },
                          }))
                        }
                        disabled={!isHealthEdit}
                      >
                        <option value="">Select</option>
                        {DIET_TYPES.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Daily Water (L)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.lifestyleData?.dailyWaterIntakeLiters ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, dailyWaterIntakeLiters: e.target.value ? Number(e.target.value) : null },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Screen Time (hours)</label>
                      <input
                        type="number"
                        min="0"
                        max="24"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.lifestyleData?.screenTimeHours ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, screenTimeHours: e.target.value ? Number(e.target.value) : null },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Work Type</label>
                      <select
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.lifestyleData?.workType ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            lifestyleData: { ...prev.lifestyleData, workType: e.target.value },
                          }))
                        }
                        disabled={!isHealthEdit}
                      >
                        <option value="">Select</option>
                        {WORK_TYPES.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* D. Women Health - Only if Female, Toggle */}
          {isFemale && (
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSection("D")}
                className="w-full flex items-center justify-between px-5 py-4 bg-gray-50 hover:bg-gray-100 transition-colors"
              >
                <span className="flex items-center gap-2 font-semibold text-gray-900">
                  <Heart className="w-5 h-5 text-primary" />
                  D. Women Health
                </span>
                {openSections.D ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>
              {openSections.D && (
                <div className="p-5 space-y-4">
                  {isHealthEdit && (
                    <div className="flex items-center gap-2">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={healthProfile.sectionsEnabled?.womenHealth ?? false}
                          onChange={(e) =>
                            setHealthProfile((prev) => ({
                              ...prev,
                              sectionsEnabled: { ...prev.sectionsEnabled, womenHealth: e.target.checked },
                            }))
                          }
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        <span className="ml-2 text-sm font-medium text-gray-700">Enable this section</span>
                      </label>
                    </div>
                  )}
                  {(healthProfile.sectionsEnabled?.womenHealth || !isHealthEdit) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Menstrual Cycle Regularity</label>
                        <input
                          type="text"
                          className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                          value={healthProfile.womenHealth?.menstrualCycleRegularity ?? ""}
                          onChange={(e) =>
                            setHealthProfile((prev) => ({
                              ...prev,
                              womenHealth: { ...prev.womenHealth, menstrualCycleRegularity: e.target.value },
                            }))
                          }
                          readOnly={!isHealthEdit}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Last Period Date</label>
                        <input
                          type="date"
                          className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                          value={healthProfile.womenHealth?.lastPeriodDate && /^\d{4}-\d{2}-\d{2}$/.test(healthProfile.womenHealth.lastPeriodDate) ? healthProfile.womenHealth.lastPeriodDate : ""}
                          onChange={(e) =>
                            setHealthProfile((prev) => ({
                              ...prev,
                              womenHealth: { ...prev.womenHealth, lastPeriodDate: e.target.value },
                            }))
                          }
                          readOnly={!isHealthEdit}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Pregnancy Status</label>
                        <input
                          type="text"
                          className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                          value={healthProfile.womenHealth?.pregnancyStatus ?? ""}
                          onChange={(e) =>
                            setHealthProfile((prev) => ({
                              ...prev,
                              womenHealth: { ...prev.womenHealth, pregnancyStatus: e.target.value },
                            }))
                          }
                          readOnly={!isHealthEdit}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">PCOS / Hormonal Issues</label>
                        <input
                          type="text"
                          className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                          value={healthProfile.womenHealth?.pcosHormonalIssues ?? ""}
                          onChange={(e) =>
                            setHealthProfile((prev) => ({
                              ...prev,
                              womenHealth: { ...prev.womenHealth, pcosHormonalIssues: e.target.value },
                            }))
                          }
                          readOnly={!isHealthEdit}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Menopause Status</label>
                        <input
                          type="text"
                          className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                          value={healthProfile.womenHealth?.menopauseStatus ?? ""}
                          onChange={(e) =>
                            setHealthProfile((prev) => ({
                              ...prev,
                              womenHealth: { ...prev.womenHealth, menopauseStatus: e.target.value },
                            }))
                          }
                          readOnly={!isHealthEdit}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* E. Mental Health - Toggle */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("E")}
              className="w-full flex items-center justify-between px-5 py-4 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
                <span className="flex items-center gap-2 font-semibold text-gray-900">
                  <Brain className="w-5 h-5 text-primary" />
                  E. Mental Health Baseline
                </span>
              {openSections.E ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
            {openSections.E && (
              <div className="p-5 space-y-4">
                {isHealthEdit && (
                  <div className="flex items-center gap-2">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={healthProfile.sectionsEnabled?.mentalHealth ?? false}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            sectionsEnabled: { ...prev.sectionsEnabled, mentalHealth: e.target.checked },
                          }))
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      <span className="ml-2 text-sm font-medium text-gray-700">Enable this section</span>
                    </label>
                  </div>
                )}
                {(healthProfile.sectionsEnabled?.mentalHealth || !isHealthEdit) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Mood Rating (1-10)</label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.mentalHealth?.moodRating ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            mentalHealth: { ...prev.mentalHealth, moodRating: e.target.value ? Number(e.target.value) : null },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Anxiety Level</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.mentalHealth?.anxietyLevel ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            mentalHealth: { ...prev.mentalHealth, anxietyLevel: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Depression Screening (PHQ-2/9 score, optional)</label>
                      <input
                        type="number"
                        min="0"
                        max="27"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.mentalHealth?.depressionScreeningScore ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            mentalHealth: { ...prev.mentalHealth, depressionScreeningScore: e.target.value ? Number(e.target.value) : null },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Stress Sources</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.mentalHealth?.stressSources ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            mentalHealth: { ...prev.mentalHealth, stressSources: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Therapy History (optional)</label>
                      <input
                        type="text"
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.mentalHealth?.therapyHistory ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            mentalHealth: { ...prev.mentalHealth, therapyHistory: e.target.value },
                          }))
                        }
                        readOnly={!isHealthEdit}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* F. Device Integration - Toggle */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection("F")}
              className="w-full flex items-center justify-between px-5 py-4 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
                <span className="flex items-center gap-2 font-semibold text-gray-900">
                  <Smartphone className="w-5 h-5 text-primary" />
                  F. Smartwatch / Device Integration
                </span>
              {openSections.F ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
            {openSections.F && (
              <div className="p-5 space-y-4">
                {isHealthEdit && (
                  <div className="flex items-center gap-2">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={healthProfile.sectionsEnabled?.deviceIntegration ?? false}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            sectionsEnabled: { ...prev.sectionsEnabled, deviceIntegration: e.target.checked },
                          }))
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      <span className="ml-2 text-sm font-medium text-gray-700">Enable this section</span>
                    </label>
                  </div>
                )}
                {(healthProfile.sectionsEnabled?.deviceIntegration || !isHealthEdit) && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Device Type</label>
                      <select
                        className="w-full bg-gray-50 border border-gray-300 rounded-lg px-3 py-2"
                        value={healthProfile.deviceIntegration?.deviceType ?? ""}
                        onChange={(e) =>
                          setHealthProfile((prev) => ({
                            ...prev,
                            deviceIntegration: { ...prev.deviceIntegration, deviceType: e.target.value },
                          }))
                        }
                        disabled={!isHealthEdit}
                      >
                        <option value="">Select</option>
                        {DEVICE_TYPES.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                    {isHealthEdit && (
                      <div className="flex items-center gap-2">
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={healthProfile.deviceIntegration?.autoSyncPermission ?? false}
                            onChange={(e) =>
                              setHealthProfile((prev) => ({
                                ...prev,
                                deviceIntegration: { ...prev.deviceIntegration, autoSyncPermission: e.target.checked },
                              }))
                            }
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-200 peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                          <span className="ml-2 text-sm font-medium text-gray-700">Auto Sync Permission</span>
                        </label>
                      </div>
                    )}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Health Data Permissions</label>
                      <div className="flex flex-wrap gap-4">
                        {["heartRate", "sleep", "steps", "calories", "spO2"].map((key) => (
                          <label key={key} className="inline-flex items-center">
                            <input
                              type="checkbox"
                              checked={healthProfile.deviceIntegration?.permissions?.[key] ?? false}
                              onChange={(e) =>
                                setHealthProfile((prev) => ({
                                  ...prev,
                                  deviceIntegration: {
                                    ...prev.deviceIntegration,
                                    permissions: { ...prev.deviceIntegration.permissions, [key]: e.target.checked },
                                  },
                                }))
                              }
                              disabled={!isHealthEdit}
                              className="rounded border-gray-300 text-primary focus:ring-primary"
                            />
                            <span className="ml-1 text-sm capitalize">{key === "spO2" ? "SpO2" : key}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {isHealthEdit && (
            <div className="border-t border-gray-200 pt-8 flex flex-col sm:flex-row gap-4 sm:justify-end">
              <button
                onClick={() => setIsHealthEdit(false)}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors duration-200"
              >
                Cancel
              </button>
              <button
                onClick={updateHealthProfileData}
                disabled={healthLoading}
                className="flex items-center justify-center space-x-2 bg-gradient-to-r from-primary to-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:from-blue-600 hover:to-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                {healthLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Health Profile</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MyProfile

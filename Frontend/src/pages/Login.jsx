import { useContext, useEffect, useState, useCallback, memo } from "react"
import { AppContext } from "../context/AppContext"
import { toast } from "react-toastify"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import { Eye, EyeOff, Mail, Lock, User, Shield, ArrowRight, AlertTriangle } from "lucide-react"

const Login = memo(() => {
  const { backendUrl, token, setToken, clinicToken, setClinicToken, registeredWallet, setRegisteredWallet } = useContext(AppContext)
  const navigate = useNavigate()

  const [authMode, setAuthMode] = useState("signup")
  const [accountType, setAccountType] = useState("patient") // patient | clinic
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    clinicName: "",
    speciality: "",
    degree: "",
    experience: "",
    about: "",
    fees: "",
    addressLine1: "",
    addressLine2: "",
    phone: "",
    gender: "",
    dob: "",
    whatsappNumber: "",
    whatsappSameAsPhone: true,
    consentWhatsApp: true,
    consentSms: false,
    consentEmail: true,
    acceptedTerms: false,
  })
  const [walletAddress, setWalletAddress] = useState("")
  const [walletOptions, setWalletOptions] = useState([])
  const [clinicFiles, setClinicFiles] = useState({
    image: null,
    doctorLicense: null,
    clinicLicense: null,
  })
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState({})
  const [passwordStrength, setPasswordStrength] = useState(null)

  const validateForm = useCallback(() => {
    const newErrors = {}

    // Detect test accounts — they skip wallet requirements
    const testPatientEmail = import.meta.env.VITE_TEST_PATIENT_EMAIL
    const testClinicEmail = import.meta.env.VITE_TEST_CLINIC_EMAIL
    const isTestAccount =
      authMode === 'login' &&
      ((accountType === 'patient' && testPatientEmail && formData.email.trim().toLowerCase() === testPatientEmail.toLowerCase()) ||
       (accountType === 'clinic' && testClinicEmail && formData.email.trim().toLowerCase() === testClinicEmail.toLowerCase()))

    if (!isTestAccount && !walletAddress) {
      newErrors.wallet = "Please connect your Metamask wallet"
    } else if (!isTestAccount && !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      newErrors.wallet = "Wallet address looks invalid"
    }

    if (authMode === "signup" && !formData.name.trim()) {
      newErrors.name = "Full name is required"
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email is required"
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Email is invalid"
    }

    if (!formData.password) {
      newErrors.password = "Password is required"
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters"
    }

    if (authMode === "signup" && accountType === "patient") {
      if (!formData.phone.trim()) {
        newErrors.phone = "Mobile number is required"
      }

      if (!formData.acceptedTerms) {
        newErrors.legal = "You must accept the terms to create an account"
      }
    }

    if (authMode === "signup" && accountType === "clinic") {
      if (!formData.clinicName.trim()) {
        newErrors.clinicName = "Clinic name is required"
      }
      if (!formData.speciality.trim()) {
        newErrors.speciality = "Speciality is required"
      }
      if (!formData.degree.trim()) {
        newErrors.degree = "Degree is required"
      }
      if (!formData.experience.trim()) {
        newErrors.experience = "Experience is required"
      }
      if (!formData.about.trim()) {
        newErrors.about = "Clinic description is required"
      }
      if (!formData.addressLine1.trim()) {
        newErrors.addressLine1 = "Clinic address line 1 is required"
      }

      if (!clinicFiles.image || !clinicFiles.doctorLicense || !clinicFiles.clinicLicense) {
        newErrors.clinicDocs = "Profile image, doctor license and clinic license are required"
      }
    }

    setErrors(newErrors)

    if (newErrors.legal) {
      toast.error(newErrors.legal)
    }
    return Object.keys(newErrors).length === 0
  }, [authMode, formData, walletAddress, accountType, clinicFiles])

  const checkPasswordStrength = useCallback((password) => {
    if (!password) {
      setPasswordStrength(null)
      return
    }

    const hasLowerCase = /[a-z]/.test(password)
    const hasUpperCase = /[A-Z]/.test(password)
    const hasNumbers = /\d/.test(password)
    const hasSpecialChars = /[!@#$%^&*(),.?":{}|<>]/.test(password)

    const strength = (hasLowerCase ? 1 : 0) + (hasUpperCase ? 1 : 0) + (hasNumbers ? 1 : 0) + (hasSpecialChars ? 1 : 0)

    if (password.length < 6) {
      setPasswordStrength("weak")
    } else if (strength <= 2) {
      setPasswordStrength("weak")
    } else if (strength === 3) {
      setPasswordStrength("medium")
    } else {
      setPasswordStrength("strong")
    }
  }, [])

  const onSubmitHandler = useCallback(async (e) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }
    
    setIsLoading(true)
    
    try {
      // Detect test accounts to skip MetaMask entirely
      const testPatientEmail = import.meta.env.VITE_TEST_PATIENT_EMAIL
      const testClinicEmail = import.meta.env.VITE_TEST_CLINIC_EMAIL
      const isTestAccount =
        authMode === 'login' &&
        ((accountType === 'patient' && testPatientEmail && formData.email.trim().toLowerCase() === testPatientEmail.toLowerCase()) ||
         (accountType === 'clinic' && testClinicEmail && formData.email.trim().toLowerCase() === testClinicEmail.toLowerCase()))

      // Ensure current MetaMask account matches the selected walletAddress
      if (!isTestAccount && window.ethereum) {
        const accounts = await window.ethereum.request({ method: "eth_accounts" })

        if (!accounts || accounts.length === 0) {
          toast.error("No wallet connected. Please open MetaMask and connect your wallet.")
          setIsLoading(false)
          return
        }

        const currentWallet = accounts[0]?.toLowerCase()
        const selectedWallet = walletAddress?.toLowerCase()

        if (!selectedWallet || currentWallet !== selectedWallet) {
          toast.error(
            selectedWallet
              ? `Wallet mismatch. Please switch MetaMask to ${selectedWallet.substring(0, 6)}...${selectedWallet.substring(38)} and try again.`
              : "Please select a wallet account before continuing."
          )
          setIsLoading(false)
          return
        }
      }

      if (authMode === "signup") {
        if (accountType === "patient") {
          const { data } = await axios.post(`${backendUrl}/api/user/register`, {
            name: formData.name,
            password: formData.password,
            email: formData.email,
            walletAddress,
            phone: formData.phone,
            gender: formData.gender,
            dob: formData.dob,
            whatsappNumber: formData.whatsappNumber,
            whatsappSameAsPhone: formData.whatsappSameAsPhone,
            consentWhatsApp: formData.consentWhatsApp,
            consentSms: formData.consentSms,
            consentEmail: formData.consentEmail,
            acceptedTerms: formData.acceptedTerms,
          })

          if (data.success) {
            localStorage.setItem("utoken", data.token)
            setToken(data.token)
            setRegisteredWallet(walletAddress)
            toast.success("Patient account created successfully!")
          } else {
            toast.error(data.message)
          }
        } else {
          // Full clinic onboarding with documents
          const payload = new FormData()
          payload.append("name", formData.name)
          payload.append("clinicName", formData.clinicName || formData.name)
          payload.append("email", formData.email)
          payload.append("password", formData.password)
          payload.append("walletAddress", walletAddress)
          payload.append("speciality", formData.speciality)
          payload.append("degree", formData.degree)
          payload.append("experience", formData.experience)
          payload.append("about", formData.about)
          payload.append(
            "address",
            JSON.stringify({ line1: formData.addressLine1, line2: formData.addressLine2 })
          )

          if (clinicFiles.image) payload.append("image", clinicFiles.image)
          if (clinicFiles.doctorLicense) payload.append("doctorLicense", clinicFiles.doctorLicense)
          if (clinicFiles.clinicLicense) payload.append("clinicLicense", clinicFiles.clinicLicense)

          const { data } = await axios.post(`${backendUrl}/api/doctor/register`, payload, {
            headers: { "Content-Type": "multipart/form-data" },
          })

          if (data.success) {
            toast.success("Clinic registered. Awaiting admin verification.")
          } else {
            toast.error(data.message)
          }
        }
      } else {
        if (accountType === "patient") {
          const { data } = await axios.post(`${backendUrl}/api/user/login`, {
            password: formData.password,
            email: formData.email,
            walletAddress,
          })

          if (data.success) {
            localStorage.setItem("utoken", data.token)
            setToken(data.token)
            setRegisteredWallet(walletAddress || registeredWallet || "")
            navigate("/user-dashboard")
            toast.success("Welcome back!")
          } else {
            toast.error(data.message)
          }
        } else {
          const { data } = await axios.post(`${backendUrl}/api/doctor/login`, {
            password: formData.password,
            email: formData.email,
            walletAddress,
          })

          if (data.success) {
            localStorage.setItem("ctoken", data.token)
            setClinicToken(data.token)
            navigate("/clinic-dashboard")
            toast.success("Welcome to your clinic dashboard!")
          } else {
            toast.error(data.message)
          }
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong")
    } finally {
      setIsLoading(false)
    }
  }, [authMode, backendUrl, formData, navigate, setToken, setClinicToken, validateForm, accountType, walletAddress, clinicFiles, registeredWallet])

    const handleInputChange = useCallback(
      (e) => {
        const { name, value, type, checked } = e.target
        const fieldValue = type === "checkbox" ? checked : value

        setFormData((prev) => {
          const updated = { ...prev, [name]: fieldValue }

          if (name === "whatsappSameAsPhone" && fieldValue) {
            updated.whatsappNumber = prev.phone
          }
          if (name === "phone" && prev.whatsappSameAsPhone) {
            updated.whatsappNumber = value
          }

          return updated
        })

        if (errors[name]) {
          setErrors((prev) => ({ ...prev, [name]: undefined }))
        }

        if (name === "password") {
          checkPasswordStrength(value)
        }

        if (name === "acceptedTerms" && !fieldValue) {
          toast.info("You need to accept the terms before creating an account.")
        }
      },
      [errors, checkPasswordStrength],
    )

    const toggleAuthMode = useCallback(() => {
      setAuthMode((prev) => (prev === "signup" ? "login" : "signup"))
      setErrors({})
      setPasswordStrength(null)
    }, [])

    useEffect(() => {
      if (token) {
        navigate("/user-dashboard")
      }
    }, [token, navigate])

    useEffect(() => {
      window.scrollTo(0, 0);
    }, []);

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebPage",
              name: authMode === "signup" ? "Create Account - CareMatrix" : "Sign In - CareMatrix",
              description:
                authMode === "signup"
                  ? "Create your CareMatrix account to book appointments with trusted doctors"
                  : "Sign in to your CareMatrix account to manage your appointments and healthcare",
            }),
          }}
        />

        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
          <div className="absolute inset-0 opacity-5">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.1),transparent_70%)]" />
          </div>

          <div className="relative max-w-md w-full space-y-8">
            <div className="text-center space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-primary to-blue-600 rounded-2xl shadow-lg">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-gray-900">
                  {authMode === "signup" ? "Create Account" : "Welcome Back"}
                </h2>
                <p className="mt-2 text-gray-600">
                  {authMode === "signup"
                    ? "Join thousands of patients who trust our platform"
                    : "Sign in to book your next appointment"}
                </p>
              </div>
            </div>

            <form
              onSubmit={onSubmitHandler}
              className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 space-y-6"
            >
              {/* Account type selection: Patient vs Clinic */}
              <div className="flex justify-center gap-4 mb-2">
                <button
                  type="button"
                  onClick={() => setAccountType("patient")}
                  className={`px-4 py-2 rounded-full text-sm border ${accountType === "patient" ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-300"}`}
                >
                  Patient
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType("clinic")}
                  className={`px-4 py-2 rounded-full text-sm border ${accountType === "clinic" ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-300"}`}
                >
                  Clinic
                </button>
              </div>

              {authMode === "signup" && (
                <div className="space-y-2">
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                    {accountType === "clinic" ? "Doctor Name" : "Full Name"}
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="name"
                      type="text"
                      value={formData.name}
                      onChange={handleInputChange}
                      name="name"
                      className={`block w-full pl-10 pr-3 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors duration-200 ${errors.name ? "border-red-300 bg-red-50" : "border-gray-300 hover:border-gray-400"
                        }`}
                      placeholder="Enter your full name"
                      aria-describedby={errors.name ? "name-error" : undefined}
                    />
                  </div>
                  {errors.name && (
                    <p id="name-error" className="text-sm text-red-600 flex items-center">
                      <AlertTriangle className="w-4 h-4 mr-1" />
                      {errors.name}
                    </p>
                  )}
                </div>
              )}

              {authMode === "signup" && accountType === "clinic" && (
                <>
                  <div className="space-y-2">
                    <label htmlFor="clinicName" className="block text-sm font-medium text-gray-700">
                      Clinic Name
                    </label>
                    <input
                      id="clinicName"
                      type="text"
                      name="clinicName"
                      value={formData.clinicName}
                      onChange={handleInputChange}
                      className="block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent border-gray-300 hover:border-gray-400"
                      placeholder="Enter clinic name"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700">Speciality</label>
                      <input
                        type="text"
                        name="speciality"
                        value={formData.speciality}
                        onChange={handleInputChange}
                        className="block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent border-gray-300 hover:border-gray-400"
                        placeholder="e.g. Cardiology"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700">Degree</label>
                      <input
                        type="text"
                        name="degree"
                        value={formData.degree}
                        onChange={handleInputChange}
                        className="block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent border-gray-300 hover:border-gray-400"
                        placeholder="e.g. MBBS, MD"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Experience (years)</label>
                    <input
                      type="number"
                      min="0"
                      name="experience"
                      value={formData.experience}
                      onChange={handleInputChange}
                      className="block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent border-gray-300 hover:border-gray-400"
                      placeholder="e.g. 5"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">About Clinic</label>
                    <textarea
                      name="about"
                      rows={3}
                      value={formData.about}
                      onChange={handleInputChange}
                      className="block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent border-gray-300 hover:border-gray-400"
                      placeholder="Short description about clinic and services"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Clinic Address</label>
                    <input
                      type="text"
                      name="addressLine1"
                      value={formData.addressLine1}
                      onChange={handleInputChange}
                      className="block w-full px-3 py-2 mb-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent border-gray-300 hover:border-gray-400"
                      placeholder="Address line 1"
                    />
                    <input
                      type="text"
                      name="addressLine2"
                      value={formData.addressLine2}
                      onChange={handleInputChange}
                      className="block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent border-gray-300 hover:border-gray-400"
                      placeholder="Address line 2 (optional)"
                    />
                  </div>
                </>
              )}

              {authMode === "signup" && accountType === "patient" && (
                <>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Mobile Number</label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className={`block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors duration-200 ${errors.phone ? "border-red-300 bg-red-50" : "border-gray-300 hover:border-gray-400"}`}
                      placeholder="Enter your mobile number"
                    />
                    {errors.phone && (
                      <p className="text-sm text-red-600 flex items-center">
                        <AlertTriangle className="w-4 h-4 mr-1" />
                        {errors.phone}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700">Gender</label>
                      <select
                        name="gender"
                        value={formData.gender}
                        onChange={handleInputChange}
                        className={`block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent ${errors.gender ? "border-red-300 bg-red-50" : "border-gray-300 hover:border-gray-400"}`}
                      >
                        <option value="">Select</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                        <option value="Prefer not to say">Prefer not to say</option>
                      </select>
                      {errors.gender && (
                        <p className="text-sm text-red-600 flex items-center">
                          <AlertTriangle className="w-4 h-4 mr-1" />
                          {errors.gender}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700">Date of Birth</label>
                      <input
                        type="date"
                        name="dob"
                        value={formData.dob}
                        onChange={handleInputChange}
                        className={`block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent ${errors.dob ? "border-red-300 bg-red-50" : "border-gray-300 hover:border-gray-400"}`}
                      />
                      {errors.dob && (
                        <p className="text-sm text-red-600 flex items-center">
                          <AlertTriangle className="w-4 h-4 mr-1" />
                          {errors.dob}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">WhatsApp Number</label>
                    <div className="flex items-center gap-2 mb-1">
                      <input
                        id="whatsappSameAsPhone"
                        type="checkbox"
                        name="whatsappSameAsPhone"
                        checked={formData.whatsappSameAsPhone}
                        onChange={handleInputChange}
                        className="h-4 w-4 text-primary border-gray-300 rounded"
                      />
                      <label htmlFor="whatsappSameAsPhone" className="text-xs text-gray-600">
                        Same as mobile number
                      </label>
                    </div>
                    {!formData.whatsappSameAsPhone && (
                      <input
                        type="tel"
                        name="whatsappNumber"
                        value={formData.whatsappNumber}
                        onChange={handleInputChange}
                        className="block w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent border-gray-300 hover:border-gray-400"
                        placeholder="Enter WhatsApp number"
                      />
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="text-sm font-medium text-gray-700">Communication Preferences</p>
                    <div className="flex flex-col gap-1 text-sm text-gray-700">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          name="consentWhatsApp"
                          checked={formData.consentWhatsApp}
                          onChange={handleInputChange}
                          className="h-4 w-4 text-primary border-gray-300 rounded"
                        />
                        <span>WhatsApp notifications</span>
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          name="consentSms"
                          checked={formData.consentSms}
                          onChange={handleInputChange}
                          className="h-4 w-4 text-primary border-gray-300 rounded"
                        />
                        <span>SMS alerts</span>
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          name="consentEmail"
                          checked={formData.consentEmail}
                          onChange={handleInputChange}
                          className="h-4 w-4 text-primary border-gray-300 rounded"
                        />
                        <span>Email alerts</span>
                      </label>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-sm font-medium text-gray-700">Legal &amp; Data Consent</p>
                    <div className="flex flex-col gap-1 text-xs text-gray-700">
                      <label className="inline-flex items-start gap-2">
                        <input
                          type="checkbox"
                          name="acceptedTerms"
                          checked={formData.acceptedTerms}
                          onChange={handleInputChange}
                          className="h-4 w-4 mt-0.5 text-primary border-gray-300 rounded"
                        />
                        <span>
                          I agree to the
                          {" "}
                          <span className="text-primary">Terms &amp; Conditions</span>,{" "}
                          <span className="text-primary">Privacy Policy</span>, Medical Disclaimer,
                          health data usage for AI predictions, and emergency data sharing as described.
                        </span>
                      </label>
                    </div>
                    {errors.legal && (
                      <p className="text-sm text-red-600 flex items-center mt-1">
                        <AlertTriangle className="w-4 h-4 mr-1" />
                        {errors.legal}
                      </p>
                    )}
                  </div>
                </>
              )}

              <div className="space-y-2">
                <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    name="email"
                    className={`block w-full pl-10 pr-3 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors duration-200 ${errors.email ? "border-red-300 bg-red-50" : "border-gray-300 hover:border-gray-400"
                      }`}
                    placeholder="Enter your email"
                    aria-describedby={errors.email ? "email-error" : undefined}
                  />
                </div>
                {errors.email && (
                  <p id="email-error" className="text-sm text-red-600 flex items-center">
                    <AlertTriangle className="w-4 h-4 mr-1" />
                    {errors.email}
                  </p>
                )}
              </div>

              {/* Metamask wallet connection */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Wallet</label>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (!window.ethereum) {
                            toast.error("Metamask not detected in this browser")
                            return
                          }
                          const accounts = await window.ethereum.request({ method: "eth_requestAccounts" })
                          if (accounts && accounts.length > 0) {
                            setWalletOptions(accounts)
                            // Auto-select first for convenience but still let user switch
                            setWalletAddress(accounts[0])
                            setErrors((prev) => ({ ...prev, wallet: undefined }))
                            toast.success("Wallet connected")
                          }
                        } catch (err) {
                          console.error(err)
                          toast.error("Failed to connect wallet")
                        }
                      }}
                      className="px-3 py-2 text-sm rounded-md bg-gray-900 text-white hover:bg-gray-800"
                    >
                      {walletAddress ? "Reconnect / Change" : "Connect Metamask"}
                    </button>
                    {walletAddress && (
                      <span className="text-xs text-gray-500 truncate max-w-[180px]">
                        {walletAddress}
                      </span>
                    )}
                  </div>

                  {walletOptions.length > 1 && (
                    <div className="flex flex-col gap-1">
                      <p className="text-xs text-gray-500">Select account to use:</p>
                      <select
                        className="border border-gray-300 rounded-md px-2 py-1 text-xs"
                        value={walletAddress}
                        onChange={(e) => {
                          setWalletAddress(e.target.value)
                          setErrors((prev) => ({ ...prev, wallet: undefined }))
                        }}
                      >
                        {walletOptions.map((acc) => (
                          <option key={acc} value={acc}>
                            {acc}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                {errors.wallet && (
                  <p className="text-sm text-red-600 flex items-center">
                    <AlertTriangle className="w-4 h-4 mr-1" />
                    {errors.wallet}
                  </p>
                )}
              </div>

              {authMode === "signup" && accountType === "clinic" && (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-gray-700">Verification Documents</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-gray-600">Profile Image</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setClinicFiles((prev) => ({ ...prev, image: e.target.files?.[0] || null }))
                        }
                        className="block w-full text-xs text-gray-600 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-gray-600">Doctor License</label>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={(e) =>
                          setClinicFiles((prev) => ({ ...prev, doctorLicense: e.target.files?.[0] || null }))
                        }
                        className="block w-full text-xs text-gray-600 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-gray-600">Clinic License</label>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={(e) =>
                        setClinicFiles((prev) => ({ ...prev, clinicLicense: e.target.files?.[0] || null }))
                      }
                      className="block w-full text-xs text-gray-600 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/90"
                    />
                  </div>
                  {errors.clinicDocs && (
                    <p className="text-sm text-red-600 flex items-center">
                      <AlertTriangle className="w-4 h-4 mr-1" />
                      {errors.clinicDocs}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={handleInputChange}
                    name="password"
                    className={`block w-full pl-10 pr-10 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors duration-200 ${errors.password ? "border-red-300 bg-red-50" : "border-gray-300 hover:border-gray-400"
                      }`}
                    placeholder="Enter your password"
                    aria-describedby={errors.password ? "password-error" : undefined}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                    ) : (
                      <Eye className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p id="password-error" className="text-sm text-red-600 flex items-center">
                    <AlertTriangle className="w-4 h-4 mr-1" />
                    {errors.password}
                  </p>
                )}

                {authMode === "signup" && passwordStrength && (
                  <div className="mt-2">
                    <div className="flex items-center space-x-2">
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${passwordStrength === "weak"
                            ? "bg-red-500 w-1/3"
                            : passwordStrength === "medium"
                              ? "bg-yellow-500 w-2/3"
                              : "bg-green-500 w-full"
                          }`}
                        />
                      </div>
                      <span
                        className={`text-xs font-medium ${passwordStrength === "weak"
                          ? "text-red-600"
                          : passwordStrength === "medium"
                            ? "text-yellow-600"
                            : "text-green-600"
                        }`}
                      >
                        {passwordStrength === "weak" ? "Weak" : passwordStrength === "medium" ? "Medium" : "Strong"}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="group relative w-full flex justify-center items-center space-x-2 py-3 px-4 border 
                       border-transparent text-sm font-medium rounded-lg text-white bg-gradient-to-r 
                       from-primary to-blue-600 hover:from-blue-600 hover:to-primary focus:outline-none 
                       focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50 
                       disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-[1.02]"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>{authMode === "signup" ? "Create Account" : "Sign In"}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
                  </>
                )}
              </button>

              <div className="text-center">
                <p className="text-sm text-gray-600">
                  {authMode === "signup" ? "Already have an account?" : "Don't have an account?"}{" "}
                  <button
                    type="button"
                    onClick={toggleAuthMode}
                    className="font-medium text-primary hover:text-blue-600 transition-colors duration-200"
                  >
                    {authMode === "signup" ? "Sign in here" : "Create one now"}
                  </button>
                </p>
              </div>
            </form>

            <div className="text-center">
              <p className="text-xs text-gray-500">
                By continuing, you agree to our{" "}
                <a href="#" className="text-primary hover:underline">
                  Terms of Service
                </a>{" "}
                and{" "}
                <a href="#" className="text-primary hover:underline">
                  Privacy Policy
                </a>
                . Your data is encrypted and secure.
              </p>
            </div>
          </div>
        </div>
    </>
  )
})

Login.displayName = "Login"

export default Login

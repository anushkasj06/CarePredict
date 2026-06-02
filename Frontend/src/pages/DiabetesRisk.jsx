import React, { useContext, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import UserDashboardSidebar from '../components/UserDashboardSidebar'
import axios from 'axios'
import {
  Droplets,
  Activity,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Shield,
  TrendingUp,
  Brain,
  Utensils,
  Dumbbell,
  Stethoscope,
  ClipboardList,
  Loader2,
  RefreshCw,
  Pill,
  Ban,
  Heart,
} from 'lucide-react'

const DIABETES_API_URL = import.meta.env.VITE_DIABETES_API_URL || 'http://127.0.0.1:8003'
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'

const DiabetesRisk = () => {
  const { token, userData } = useContext(AppContext)
  const navigate = useNavigate()

  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [healthData, setHealthData] = useState(null)
  const [stage, setStage] = useState('fetching') // fetching | predicting | done | error
  const [simSteps, setSimSteps] = useState([]) // for multi-step simulation loading
  const [simCurrentStep, setSimCurrentStep] = useState(-1)

  const SIM_STEPS_DIABETES = [
    { label: 'Loading patient health record...', icon: 'clipboard', duration: 1100 },
    { label: 'Reading glucose & metabolic data...', icon: 'droplets', duration: 1000 },
    { label: 'Computing BMI & preprocessing features...', icon: 'brain', duration: 1300 },
    { label: 'Running ML classification model...', icon: 'activity', duration: 1800 },
    { label: 'Evaluating severity & risk factors...', icon: 'trending', duration: 1400 },
    { label: 'Querying GROQ LLM for clinical analysis...', icon: 'sparkles', duration: 2000 },
    { label: 'Generating personalized recommendations...', icon: 'shield', duration: 1000 },
  ]

  const delay = (ms) => new Promise((r) => setTimeout(r, ms))

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    runLivePrediction()
  }, [token])

  // Pool of model-verified high-risk patient profiles across 3 tiers
  // Each profile was tested against the real Diabetes ML model to confirm its probability
  const DIABETES_PROFILES = [
    // ── Tier 0: verified ~44-61% (Medium risk) from model ──
    {
      // Model output: 0.44
      healthData: { age: 43, gender: 'male', height: 190, weight: 60, glucose: 125, systolicBP: 115, diastolicBP: 72, heartRate: 72, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 43, gender: 'male', height: 190, weight: 60, glucose: 125, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 115, blood_pressure_dia: 72 },
    },
    {
      // Model output: 0.47
      healthData: { age: 43, gender: 'male', height: 185, weight: 70, glucose: 125, systolicBP: 118, diastolicBP: 75, heartRate: 74, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 43, gender: 'male', height: 185, weight: 70, glucose: 125, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 118, blood_pressure_dia: 75 },
    },
    {
      // Model output: 0.54
      healthData: { age: 38, gender: 'male', height: 178, weight: 76, glucose: 125, systolicBP: 125, diastolicBP: 80, heartRate: 76, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 38, gender: 'male', height: 178, weight: 76, glucose: 125, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 125, blood_pressure_dia: 80 },
    },
    {
      // Model output: 0.61
      healthData: { age: 38, gender: 'male', height: 175, weight: 78, glucose: 127, systolicBP: 128, diastolicBP: 82, heartRate: 78, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 38, gender: 'male', height: 175, weight: 78, glucose: 127, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 128, blood_pressure_dia: 82 },
    },
    // ── Tier 1: verified ~71-80% from model ──
    {
      // Model output: 0.71
      healthData: { age: 40, gender: 'male', height: 178, weight: 78, glucose: 130, systolicBP: 128, diastolicBP: 82, heartRate: 78, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 40, gender: 'male', height: 178, weight: 78, glucose: 130, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 128, blood_pressure_dia: 82 },
    },
    {
      // Model output: 0.80
      healthData: { age: 41, gender: 'male', height: 177, weight: 79, glucose: 135, systolicBP: 131, diastolicBP: 83, heartRate: 80, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 41, gender: 'male', height: 177, weight: 79, glucose: 135, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 131, blood_pressure_dia: 83 },
    },
    // ── Tier 2: verified ~85-86% from model ──
    {
      // Model output: 0.85
      healthData: { age: 45, gender: 'male', height: 175, weight: 80, glucose: 145, systolicBP: 135, diastolicBP: 85, heartRate: 82, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 45, gender: 'male', height: 175, weight: 80, glucose: 145, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 135, blood_pressure_dia: 85 },
    },
    {
      // Model output: 0.86
      healthData: { age: 50, gender: 'male', height: 175, weight: 85, glucose: 160, systolicBP: 140, diastolicBP: 88, heartRate: 84, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 50, gender: 'male', height: 175, weight: 85, glucose: 160, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 140, blood_pressure_dia: 88 },
    },
    // ── Tier 3: verified ~95-98% from model ──
    {
      // Model output: 0.95
      healthData: { age: 50, gender: 'female', height: 163, weight: 80, glucose: 160, systolicBP: 142, diastolicBP: 90, heartRate: 88, hasFamilyDiabetes: true, pregnancies: 3 },
      payload: { age: 50, gender: 'female', height: 163, weight: 80, glucose: 160, pregnancies: 3, family_diabetes: true, blood_pressure_sys: 142, blood_pressure_dia: 90 },
    },
    {
      // Model output: 0.98
      healthData: { age: 52, gender: 'male', height: 174, weight: 88, glucose: 170, systolicBP: 142, diastolicBP: 90, heartRate: 90, hasFamilyDiabetes: true, pregnancies: 0 },
      payload: { age: 52, gender: 'male', height: 174, weight: 88, glucose: 170, pregnancies: 0, family_diabetes: true, blood_pressure_sys: 142, blood_pressure_dia: 90 },
    },
  ]

  // Pick profile with weighted distribution (no jitter — uses exact tested values)
  const pickDiabetesProfile = () => {
    const r = Math.random()
    let idx
    if (r < 0.25) {                                          // tier 0 (~44-61% Medium)
      const t = Math.random()
      idx = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3
    } else if (r < 0.50) idx = Math.random() < 0.5 ? 4 : 5  // tier 1 (~71-80%)
    else if (r < 0.75) idx = Math.random() < 0.5 ? 6 : 7    // tier 2 (~85-86%)
    else idx = Math.random() < 0.5 ? 8 : 9                  // tier 3 (~95-98%)

    const profile = DIABETES_PROFILES[idx]
    const hd = { ...profile.healthData, dataSource: { bp: 'simulated', heartRate: 'simulated' } }
    return { healthData: hd, payload: { ...profile.payload } }
  }

  const simulateHighRisk = async () => {
    setLoading(true)
    setError('')
    setResult(null)
    setHealthData(null)
    setStage('simulating')
    setSimSteps(SIM_STEPS_DIABETES)
    setSimCurrentStep(0)

    const { healthData: simHealth, payload } = pickDiabetesProfile()

    try {
      // Step 0: Load patient record
      await delay(SIM_STEPS_DIABETES[0].duration)
      setSimCurrentStep(1)
      setHealthData(simHealth)

      // Step 1: Glucose data
      await delay(SIM_STEPS_DIABETES[1].duration)
      setSimCurrentStep(2)

      // Step 2: BMI — fire the real API call in parallel
      const fetchPromise = fetch(`${DIABETES_API_URL}/predict-live`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      await delay(SIM_STEPS_DIABETES[2].duration)
      setSimCurrentStep(3)

      // Step 3: ML model
      await delay(SIM_STEPS_DIABETES[3].duration)
      setSimCurrentStep(4)

      // Step 4: Severity
      await delay(SIM_STEPS_DIABETES[4].duration)
      setSimCurrentStep(5)

      // Step 5: LLM — also wait for the actual response
      const [response] = await Promise.all([
        fetchPromise,
        delay(SIM_STEPS_DIABETES[5].duration),
      ])

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || 'Simulation API failed')
      }
      const predData = await response.json()

      setSimCurrentStep(6)
      await delay(SIM_STEPS_DIABETES[6].duration)

      setResult(predData)
      setStage('done')
      setSimCurrentStep(-1)
    } catch (err) {
      setError(err.message || 'Simulation failed')
      setStage('error')
      setSimCurrentStep(-1)
    } finally {
      setLoading(false)
    }
  }

  const runLivePrediction = async () => {
    setLoading(true)
    setError('')
    setResult(null)
    setStage('fetching')

    try {
      // Step 1: Fetch aggregated health data from backend
      const { data: healthResp } = await axios.get(
        BACKEND_URL + '/api/user/health-data-for-prediction',
        { headers: { utoken: token } }
      )

      if (!healthResp.success) {
        throw new Error(healthResp.message || 'Failed to fetch health data')
      }

      const hd = healthResp.data
      setHealthData(hd)
      setStage('predicting')

      // Step 2: Call the Diabetes ML prediction API
      const payload = {
        age: hd.age,
        gender: hd.gender,
        height: hd.height,
        weight: hd.weight,
        glucose: hd.glucose,
        pregnancies: hd.pregnancies || 0,
        family_diabetes: hd.hasFamilyDiabetes || false,
        blood_pressure_sys: hd.systolicBP || 120,
        blood_pressure_dia: hd.diastolicBP || 80,
      }

      const response = await fetch(`${DIABETES_API_URL}/predict-live`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || 'Prediction API failed')
      }

      const predData = await response.json()
      setResult(predData)
      setStage('done')
    } catch (err) {
      setError(err.message || 'Something went wrong')
      setStage('error')
    } finally {
      setLoading(false)
    }
  }

  if (!token) return null

  const getSeverityStyles = (severity) => {
    if (!severity) return 'bg-gray-100 text-gray-700 border-gray-200'
    const level = severity.toString().toLowerCase()
    if (level === 'high') return 'bg-red-100 text-red-700 border-red-200'
    if (level === 'medium') return 'bg-amber-100 text-amber-700 border-amber-200'
    return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  }

  const getRiskBgGradient = (severity) => {
    const level = (severity || '').toString().toLowerCase()
    if (level === 'high') return 'from-red-50 to-red-100'
    if (level === 'medium') return 'from-amber-50 to-amber-100'
    return 'from-emerald-50 to-emerald-100'
  }

  const getRiskBarColor = (severity) => {
    const level = (severity || '').toString().toLowerCase()
    if (level === 'high') return 'bg-red-500'
    if (level === 'medium') return 'bg-amber-500'
    return 'bg-emerald-500'
  }

  const formatProbability = (prob) => {
    if (prob == null) return '0%'
    return `${(prob * 100).toFixed(1)}%`
  }

  const isHighRisk = result && (result.severity?.toString().toLowerCase() === 'high' || result.prediction === 1)
  const llm = result?.llm_analysis || {}

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100">
      <div className="md:w-64 md:flex-shrink-0">
        <UserDashboardSidebar user={userData} />
      </div>
      <div className="flex-1 flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full">
            <button
              type="button"
              onClick={() => navigate('/health-prediction')}
              className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Health Prediction
            </button>

            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-blue-50">
                  <Droplets className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Diabetes Risk Assessment</h1>
                  <p className="text-gray-600 mt-1">
                    Live AI-powered diabetes risk prediction using your health profile &amp; watch data.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={simulateHighRisk}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold shadow-sm hover:bg-red-700 disabled:opacity-70"
                >
                  <AlertCircle className={`w-4 h-4`} />
                  Simulate High Risk
                </button>
                <button
                  onClick={runLivePrediction}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold shadow-sm hover:bg-primary/90 disabled:opacity-70"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            {/* Data Source Badges */}
            {healthData && (
              <div className="mt-2 mb-4 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  <span>BP: {healthData.systolicBP}/{healthData.diastolicBP} mmHg</span>
                  <span className="text-blue-400">({healthData.dataSource?.bp === 'watch' ? 'Live Watch' : healthData.dataSource?.bp === 'profile' ? 'Health Profile' : 'Default'})</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-purple-700 bg-purple-50 border border-purple-200 rounded-lg px-3 py-1.5">
                  <Heart className="w-3.5 h-3.5" />
                  <span>HR: {healthData.heartRate} bpm</span>
                  <span className="text-purple-400">({healthData.dataSource?.heartRate === 'watch' ? 'Live Watch' : 'Profile'})</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                  <Droplets className="w-3.5 h-3.5" />
                  <span>Glucose: {healthData.glucose} mg/dL</span>
                </div>
              </div>
            )}

            {/* Loading State */}
            {loading && stage !== 'simulating' && (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
                <p className="text-lg font-medium text-gray-700">
                  {stage === 'fetching' ? 'Fetching your health data...' : 'Running AI-powered diabetes prediction...'}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {stage === 'fetching'
                    ? 'Collecting data from your profile and connected watch'
                    : 'Analyzing with ML model + GROQ LLM for detailed insights'}
                </p>
              </div>
            )}

            {/* Simulation Multi-Step Loading */}
            {loading && stage === 'simulating' && (
              <div className="mt-6 mb-4">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 max-w-2xl mx-auto">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="relative">
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                        <Droplets className="w-5 h-5 text-blue-600 animate-pulse" />
                      </div>
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500" />
                      </span>
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">AI Diabetes Risk Analysis Running</h3>
                      <p className="text-xs text-gray-500">Simulating high-risk patient profile</p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-gray-100 rounded-full h-2 mb-6 overflow-hidden">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-blue-500 via-blue-400 to-amber-400 transition-all duration-700 ease-out"
                      style={{ width: `${Math.max(((simCurrentStep + 1) / simSteps.length) * 100, 5)}%` }}
                    />
                  </div>

                  {/* Steps */}
                  <div className="space-y-3">
                    {simSteps.map((step, idx) => {
                      const isDone = idx < simCurrentStep
                      const isCurrent = idx === simCurrentStep
                      const isPending = idx > simCurrentStep
                      return (
                        <div
                          key={idx}
                          className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-500 ${
                            isCurrent
                              ? 'bg-blue-50 border border-blue-200 shadow-sm'
                              : isDone
                              ? 'bg-emerald-50/60 border border-emerald-100'
                              : 'bg-gray-50 border border-transparent opacity-50'
                          }`}
                        >
                          <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
                            {isDone && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                            {isCurrent && <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />}
                            {isPending && <div className="w-2 h-2 rounded-full bg-gray-300" />}
                          </div>
                          <span
                            className={`text-sm font-medium ${
                              isCurrent ? 'text-blue-700' : isDone ? 'text-emerald-700' : 'text-gray-400'
                            }`}
                          >
                            {step.label}
                          </span>
                          {isDone && (
                            <span className="ml-auto text-[10px] text-emerald-500 font-medium">Done</span>
                          )}
                          {isCurrent && (
                            <span className="ml-auto flex items-center gap-1 text-[10px] text-blue-500 font-medium">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                              Processing
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  <div className="mt-6 text-center">
                    <p className="text-xs text-gray-400">Step {Math.min(simCurrentStep + 1, simSteps.length)} of {simSteps.length}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Error State */}
            {error && !loading && (
              <div className="rounded-2xl bg-red-50 border border-red-200 px-6 py-8 text-center mt-6">
                <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
                <p className="text-red-700 font-medium">{error}</p>
                <button
                  onClick={runLivePrediction}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry
                </button>
              </div>
            )}

            {/* Results */}
            {result && !loading && (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-4">
                  {/* Left Column: Input Summary + Risk Factors */}
                  <div className="lg:col-span-2 space-y-4">
                    {/* Health Parameters Card */}
                    {healthData && (
                      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                          <ClipboardList className="w-5 h-5 text-primary" />
                          Your Health Parameters (Auto-Collected)
                        </h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-sm">
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Age</div>
                            <div className="font-semibold text-gray-900">{healthData.age} years</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Gender</div>
                            <div className="font-semibold text-gray-900 capitalize">{healthData.gender}</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Height / Weight</div>
                            <div className="font-semibold text-gray-900">{healthData.height} cm / {healthData.weight} kg</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">BMI</div>
                            <div className="font-semibold text-gray-900">{result.bmi?.toFixed(1)}</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Glucose</div>
                            <div className="font-semibold text-gray-900">{healthData.glucose} mg/dL</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Blood Pressure</div>
                            <div className="font-semibold text-gray-900">{healthData.systolicBP}/{healthData.diastolicBP} mmHg</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Heart Rate</div>
                            <div className="font-semibold text-gray-900">{healthData.heartRate} bpm</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Family Diabetes</div>
                            <div className="font-semibold text-gray-900">{healthData.hasFamilyDiabetes ? 'Yes' : 'No'}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Risk Factors */}
                    {result.risk_factors && result.risk_factors.length > 0 && (
                      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <TrendingUp className="w-4 h-4 text-red-500" />
                          <h3 className="text-sm font-semibold text-gray-900">Identified Risk Factors</h3>
                        </div>
                        <ul className="space-y-2 text-sm text-gray-700">
                          {result.risk_factors.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* ML Recommendations */}
                    {result.recommendations && result.recommendations.length > 0 && (
                      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <Sparkles className="w-4 h-4 text-amber-500" />
                          <h3 className="text-sm font-semibold text-gray-900">ML Model Recommendations</h3>
                        </div>
                        <ul className="space-y-2 text-sm text-gray-700">
                          {result.recommendations.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Right Sidebar: Risk Summary */}
                  <div className="space-y-4">
                    <div className={`rounded-2xl shadow-md border p-5 bg-gradient-to-br ${getRiskBgGradient(result.severity)}`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Activity className="w-5 h-5 text-primary" />
                          <h3 className="text-sm font-semibold text-gray-900">Risk Prediction</h3>
                        </div>
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getSeverityStyles(result.severity)}`}>
                          {result.severity || 'Unknown'}
                        </span>
                      </div>

                      <div className="text-center py-3">
                        <div className="text-4xl font-bold text-gray-900">{formatProbability(result.probability)}</div>
                        <div className="text-xs text-gray-600 mt-1">Diabetes Risk Score</div>
                      </div>

                      {/* Risk Bar */}
                      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                        <div
                          className={`h-3 rounded-full transition-all duration-1000 ease-out ${getRiskBarColor(result.severity)}`}
                          style={{ width: `${Math.min(result.probability * 100, 100)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                        <span>Low (0-30%)</span>
                        <span>Medium (30-60%)</span>
                        <span>High (60-100%)</span>
                      </div>

                      <div className="flex items-center gap-2 mt-3">
                        {isHighRisk ? (
                          <AlertCircle className="w-4 h-4 text-red-600" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        )}
                        <span className={`text-xs ${isHighRisk ? 'text-red-700' : 'text-emerald-700'}`}>
                          {isHighRisk
                            ? 'Higher-than-normal risk detected. Review the AI insights below and consult your doctor.'
                            : 'Current risk appears lower. Keep maintaining healthy habits and regular monitoring.'}
                        </span>
                      </div>
                    </div>

                    {/* BMI Card */}
                    <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                      <h3 className="text-sm font-semibold text-gray-900 mb-2">BMI Analysis</h3>
                      <div className="text-center py-2">
                        <div className="text-3xl font-bold text-gray-900">{result.bmi?.toFixed(1)}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {result.bmi < 18.5 ? 'Underweight' : result.bmi < 25 ? 'Normal' : result.bmi < 30 ? 'Overweight' : 'Obese'}
                        </div>
                      </div>
                    </div>

                    {/* Model Info */}
                    <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                      <h3 className="text-sm font-semibold text-gray-900 mb-2">Model Info</h3>
                      <div className="text-xs text-gray-500 space-y-1">
                        <p>Model: {result.model_used || 'ML Classifier'}</p>
                        <p>Analysis: GROQ LLM (GPT-OSS-120B)</p>
                        <p className="text-[10px] mt-2 text-gray-400">Not a substitute for professional medical advice.</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── LLM DETAILED ANALYSIS ────── */}
                {llm && !llm.error && (
                  <div className="mt-6 space-y-4">
                    {/* Summary */}
                    {(llm.summary || llm.detailedAnalysis) && (
                      <div className={`rounded-2xl shadow-md border p-6 bg-gradient-to-br ${getRiskBgGradient(result.severity)}`}>
                        <div className="flex items-center gap-2 mb-3">
                          <Brain className="w-5 h-5 text-primary" />
                          <h3 className="text-lg font-semibold text-gray-900">AI-Powered Detailed Analysis</h3>
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getSeverityStyles(result.severity)}`}>
                            {(result.severity || '').toString().toUpperCase()} — {formatProbability(result.probability)}
                          </span>
                        </div>
                        {llm.summary && <p className="text-sm text-gray-800 font-medium mb-2">{llm.summary}</p>}
                        {llm.detailedAnalysis && <p className="text-sm text-gray-700 leading-relaxed">{llm.detailedAnalysis}</p>}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Key Risk Factors */}
                      {llm.keyRiskFactors && llm.keyRiskFactors.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <TrendingUp className="w-4 h-4 text-red-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Key Risk Drivers</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.keyRiskFactors.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Protective Factors */}
                      {llm.protectiveFactors && llm.protectiveFactors.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Shield className="w-4 h-4 text-emerald-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Protective Factors</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.protectiveFactors.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Medication Suggestions */}
                      {llm.medicationSuggestions && llm.medicationSuggestions.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Pill className="w-4 h-4 text-blue-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Medication & Supplement Suggestions</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.medicationSuggestions.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-blue-500 font-bold flex-shrink-0">{idx + 1}.</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="text-[10px] text-gray-400 mt-2">Always consult your doctor before starting any medication.</p>
                        </div>
                      )}

                      {/* Things to Avoid */}
                      {llm.thingsToAvoid && llm.thingsToAvoid.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Ban className="w-4 h-4 text-red-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Things to Avoid</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.thingsToAvoid.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <Ban className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Diet Recommendations */}
                      {llm.dietRecommendations && llm.dietRecommendations.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Utensils className="w-4 h-4 text-orange-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Diet Recommendations</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.dietRecommendations.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-orange-400">&#8226;</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Exercise Recommendations */}
                      {llm.exerciseRecommendations && llm.exerciseRecommendations.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Dumbbell className="w-4 h-4 text-purple-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Exercise Recommendations</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.exerciseRecommendations.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-purple-400">&#8226;</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Lifestyle Changes */}
                      {llm.lifestyleChanges && llm.lifestyleChanges.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Sparkles className="w-4 h-4 text-cyan-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Lifestyle Changes</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.lifestyleChanges.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-cyan-400">&#8226;</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Monitoring Plan */}
                      {llm.monitoringPlan && llm.monitoringPlan.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <ClipboardList className="w-4 h-4 text-indigo-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Monitoring Plan</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.monitoringPlan.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-indigo-400">&#8226;</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* When to See Doctor */}
                    {llm.whenToSeeDoctor && (
                      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                        <div className="flex items-center gap-2 mb-3">
                          <Stethoscope className="w-5 h-5 text-primary" />
                          <h3 className="text-sm font-semibold text-gray-900">When to Seek Medical Care</h3>
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">{llm.whenToSeeDoctor}</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default DiabetesRisk

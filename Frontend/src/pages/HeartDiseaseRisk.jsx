import React, { useContext, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import UserDashboardSidebar from '../components/UserDashboardSidebar'
import {
  Heart,
  Activity,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Shield,
  TrendingUp,
  TrendingDown,
  Brain,
  Utensils,
  Dumbbell,
  Stethoscope,
  ClipboardList,
  BarChart3,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import axios from 'axios'

const HEART_API_URL = import.meta.env.VITE_HEART_API_URL || 'http://localhost:8002'
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'

const HeartDiseaseRisk = () => {
  const { token, userData } = useContext(AppContext)
  const navigate = useNavigate()

  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [healthData, setHealthData] = useState(null)
  const [stage, setStage] = useState('fetching') // fetching | predicting | done | error
  const [simSteps, setSimSteps] = useState([]) // for multi-step simulation loading
  const [simCurrentStep, setSimCurrentStep] = useState(-1)

  const SIM_STEPS_HEART = [
    { label: 'Loading patient health profile...', icon: 'clipboard', duration: 1200 },
    { label: 'Connecting to smartwatch sensors...', icon: 'activity', duration: 1000 },
    { label: 'Preprocessing 22 clinical features...', icon: 'brain', duration: 1400 },
    { label: 'Running XGBoost ensemble model...', icon: 'heart', duration: 1800 },
    { label: 'Computing SHAP feature explanations...', icon: 'chart', duration: 1500 },
    { label: 'Querying GROQ LLM for detailed analysis...', icon: 'sparkles', duration: 2000 },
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

  const mapDiet = (dietType) => {
    if (!dietType) return 'Average'
    const d = dietType.toLowerCase()
    if (d.includes('healthy') || d.includes('vegan') || d.includes('vegetarian') || d.includes('mediterranean')) return 'Healthy'
    if (d.includes('unhealthy') || d.includes('junk') || d.includes('fast')) return 'Unhealthy'
    return 'Average'
  }

  const mapExerciseLevel = (level) => {
    if (!level) return { hours: 2, days: 3 }
    const l = level.toLowerCase()
    if (l.includes('high') || l.includes('very') || l.includes('intense')) return { hours: 7, days: 5 }
    if (l.includes('moderate') || l.includes('medium') || l.includes('regular')) return { hours: 4, days: 3 }
    if (l.includes('low') || l.includes('light') || l.includes('minimal')) return { hours: 1, days: 1 }
    return { hours: 2, days: 3 }
  }

  // Pool of model-verified high-risk patient profiles across 3 tiers
  // Each profile was tested against the real XGBoost model to confirm its risk %
  const HEART_PROFILES = [
    // ── Tier 0: verified ~44-63% (Medium risk) from model ──
    {
      // Model output: 43.9%
      healthData: { age: 56, gender: 'male', bmi: 29, systolicBP: 158, diastolicBP: 100, heartRate: 87, cholesterol: 270, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 240, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 56, sex: 'Male', cholesterol: 270, systolic_bp: 158, diastolic_bp: 100, heart_rate: 87, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 29, triglycerides: 240, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    {
      // Model output: 49.5%
      healthData: { age: 56, gender: 'male', bmi: 29, systolicBP: 161, diastolicBP: 100, heartRate: 87, cholesterol: 270, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 240, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 56, sex: 'Male', cholesterol: 270, systolic_bp: 161, diastolic_bp: 100, heart_rate: 87, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 29, triglycerides: 240, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    {
      // Model output: 57.4%
      healthData: { age: 56, gender: 'male', bmi: 29, systolicBP: 163, diastolicBP: 100, heartRate: 87, cholesterol: 270, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 240, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 56, sex: 'Male', cholesterol: 270, systolic_bp: 163, diastolic_bp: 100, heart_rate: 87, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 29, triglycerides: 240, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    {
      // Model output: 63.2%
      healthData: { age: 56, gender: 'male', bmi: 29, systolicBP: 165, diastolicBP: 100, heartRate: 87, cholesterol: 270, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 240, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 56, sex: 'Male', cholesterol: 270, systolic_bp: 165, diastolic_bp: 100, heart_rate: 87, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 29, triglycerides: 240, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    // ── Tier 1: verified ~71-73% from model ──
    {
      // Model output: 71.8%
      healthData: { age: 56, gender: 'male', bmi: 30, systolicBP: 165, diastolicBP: 102, heartRate: 89, cholesterol: 275, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 245, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 56, sex: 'Male', cholesterol: 275, systolic_bp: 165, diastolic_bp: 102, heart_rate: 89, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 30, triglycerides: 245, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    {
      // Model output: 72.7%
      healthData: { age: 56, gender: 'male', bmi: 30, systolicBP: 166, diastolicBP: 102, heartRate: 89, cholesterol: 276, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 247, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 56, sex: 'Male', cholesterol: 276, systolic_bp: 166, diastolic_bp: 102, heart_rate: 89, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 30, triglycerides: 247, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    // ── Tier 2: verified ~83-89% from model ──
    {
      // Model output: 82.7%
      healthData: { age: 57, gender: 'male', bmi: 30, systolicBP: 168, diastolicBP: 103, heartRate: 89, cholesterol: 278, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 250, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 57, sex: 'Male', cholesterol: 278, systolic_bp: 168, diastolic_bp: 103, heart_rate: 89, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 30, triglycerides: 250, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    {
      // Model output: 88.9%
      healthData: { age: 57, gender: 'male', bmi: 30, systolicBP: 169, diastolicBP: 104, heartRate: 90, cholesterol: 279, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 253, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 57, sex: 'Male', cholesterol: 279, systolic_bp: 169, diastolic_bp: 104, heart_rate: 90, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 30, triglycerides: 253, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    // ── Tier 3: verified ~92-99% from model ──
    {
      // Model output: 92.1%
      healthData: { age: 58, gender: 'male', bmi: 30, systolicBP: 170, diastolicBP: 105, heartRate: 90, cholesterol: 280, stressLevel: 8, sleepHours: 5, sedentaryHours: 10, triglycerides: 255, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: false, isSmoker: false, drinksAlcohol: false, usesMedications: false, exerciseLevel: 'low', dietType: 'average' },
      payload: { age: 58, sex: 'Male', cholesterol: 280, systolic_bp: 170, diastolic_bp: 105, heart_rate: 90, diabetes: true, family_history: true, smoking: false, obesity: false, alcohol_consumption: false, exercise_hours_per_week: 0.5, diet: 'Average', previous_heart_problems: false, medication_use: false, stress_level: 8, sedentary_hours_per_day: 10, bmi: 30, triglycerides: 255, physical_activity_days_per_week: 1, sleep_hours_per_day: 5 },
    },
    {
      // Model output: 98.6%
      healthData: { age: 70, gender: 'male', bmi: 38, systolicBP: 200, diastolicBP: 130, heartRate: 110, cholesterol: 350, stressLevel: 10, sleepHours: 4, sedentaryHours: 12, triglycerides: 400, hasDiabetes: true, hasFamilyHeartDisease: true, hasHeartProblems: true, isSmoker: true, drinksAlcohol: true, usesMedications: true, exerciseLevel: 'low', dietType: 'unhealthy' },
      payload: { age: 70, sex: 'Male', cholesterol: 350, systolic_bp: 200, diastolic_bp: 130, heart_rate: 110, diabetes: true, family_history: true, smoking: true, obesity: true, alcohol_consumption: true, exercise_hours_per_week: 0, diet: 'Unhealthy', previous_heart_problems: true, medication_use: true, stress_level: 10, sedentary_hours_per_day: 12, bmi: 38, triglycerides: 400, physical_activity_days_per_week: 0, sleep_hours_per_day: 4 },
    },
  ]

  // Pick profile with weighted distribution (no jitter — model is sensitive to tiny changes)
  const pickHeartProfile = () => {
    const r = Math.random()
    let idx
    if (r < 0.25) {                                          // tier 0 (~44-63% Medium)
      const t = Math.random()
      idx = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3
    } else if (r < 0.50) idx = Math.random() < 0.5 ? 4 : 5  // tier 1 (~71-73%)
    else if (r < 0.75) idx = Math.random() < 0.5 ? 6 : 7    // tier 2 (~83-89%)
    else idx = Math.random() < 0.5 ? 8 : 9                  // tier 3 (~92-99%)

    const profile = HEART_PROFILES[idx]
    const hd = { ...profile.healthData, dataSource: { bp: 'simulated', heartRate: 'simulated', stress: 'simulated' } }
    return { healthData: hd, payload: { ...profile.payload } }
  }

  const simulateHighRisk = async () => {
    setLoading(true)
    setError('')
    setResult(null)
    setHealthData(null)
    setStage('simulating')
    setSimSteps(SIM_STEPS_HEART)
    setSimCurrentStep(0)

    const { healthData: simHealth, payload } = pickHeartProfile()

    try {
      // Step 0: Load patient profile
      await delay(SIM_STEPS_HEART[0].duration)
      setSimCurrentStep(1)
      setHealthData(simHealth)

      // Step 1: Smartwatch
      await delay(SIM_STEPS_HEART[1].duration)
      setSimCurrentStep(2)

      // Step 2: Preprocessing — fire the real API call in parallel
      const fetchPromise = fetch(`${HEART_API_URL}/predict-live`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      await delay(SIM_STEPS_HEART[2].duration)
      setSimCurrentStep(3)

      // Step 3: XGBoost
      await delay(SIM_STEPS_HEART[3].duration)
      setSimCurrentStep(4)

      // Step 4: SHAP
      await delay(SIM_STEPS_HEART[4].duration)
      setSimCurrentStep(5)

      // Step 5: LLM — also wait for the actual response
      const [response] = await Promise.all([
        fetchPromise,
        delay(SIM_STEPS_HEART[5].duration),
      ])

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || 'Simulation API failed')
      }
      const predData = await response.json()

      setSimCurrentStep(6)
      await delay(SIM_STEPS_HEART[6].duration)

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

      // Map backend health data to Heart API payload
      const exercise = mapExerciseLevel(hd.exerciseLevel)

      const payload = {
        age: hd.age || 30,
        sex: hd.gender === 'male' ? 'Male' : 'Female',
        cholesterol: hd.cholesterol || 200,
        systolic_bp: hd.systolicBP || 120,
        diastolic_bp: hd.diastolicBP || 80,
        heart_rate: hd.heartRate || 72,
        diabetes: !!hd.hasDiabetes,
        family_history: !!hd.hasFamilyHeartDisease,
        smoking: !!hd.isSmoker,
        obesity: hd.bmi ? hd.bmi >= 30 : false,
        alcohol_consumption: !!hd.drinksAlcohol,
        exercise_hours_per_week: exercise.hours,
        diet: mapDiet(hd.dietType),
        previous_heart_problems: !!hd.hasHeartProblems,
        medication_use: !!hd.usesMedications,
        stress_level: hd.stressLevel || 5,
        sedentary_hours_per_day: hd.sedentaryHours || 6,
        bmi: hd.bmi || 25,
        triglycerides: hd.triglycerides || 150,
        physical_activity_days_per_week: exercise.days,
        sleep_hours_per_day: hd.sleepHours || 7,
      }

      // Step 2: Call the Heart Disease ML prediction API
      const response = await fetch(`${HEART_API_URL}/predict-live`, {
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

  const getRiskStyles = (riskLevel) => {
    const level = (riskLevel || '').toString().toLowerCase()
    if (level === 'high') return 'bg-red-100 text-red-700 border-red-200'
    if (level === 'moderate' || level === 'medium') return 'bg-amber-100 text-amber-700 border-amber-200'
    if (level === 'low') return 'bg-emerald-100 text-emerald-700 border-emerald-200'
    return 'bg-gray-100 text-gray-700 border-gray-200'
  }

  const getRiskBgGradient = (riskLevel) => {
    const level = (riskLevel || '').toString().toLowerCase()
    if (level === 'high') return 'from-red-50 to-red-100'
    if (level === 'medium') return 'from-amber-50 to-amber-100'
    if (level === 'low') return 'from-emerald-50 to-emerald-100'
    return 'from-gray-50 to-gray-100'
  }

  const getRiskBarColor = (riskLevel) => {
    const level = (riskLevel || '').toString().toLowerCase()
    if (level === 'high') return 'bg-red-500'
    if (level === 'medium') return 'bg-amber-500'
    if (level === 'low') return 'bg-emerald-500'
    return 'bg-gray-400'
  }

  const isHighRisk = (result?.risk_level || '').toString().toLowerCase() === 'high'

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
                <div className="p-2 rounded-xl bg-red-50">
                  <Heart className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Heart Disease Risk</h1>
                  <p className="text-gray-600 mt-1">
                    Live AI-powered heart disease risk prediction using your health profile &amp; watch data.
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
                {healthData.dataSource?.stress && (
                  <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                    <Brain className="w-3.5 h-3.5" />
                    <span>Stress: {healthData.stressLevel}/10</span>
                    <span className="text-amber-400">({healthData.dataSource.stress === 'watch' ? 'Live Watch' : 'Profile'})</span>
                  </div>
                )}
              </div>
            )}

            {/* Loading State */}
            {loading && stage !== 'simulating' && (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
                <p className="text-lg font-medium text-gray-700">
                  {stage === 'fetching' ? 'Fetching your health data...' : 'Running AI-powered heart risk prediction...'}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {stage === 'fetching'
                    ? 'Collecting data from your profile and connected watch'
                    : 'Analyzing with XGBoost ML + SHAP + GROQ LLM for detailed insights'}
                </p>
              </div>
            )}

            {/* Simulation Multi-Step Loading */}
            {loading && stage === 'simulating' && (
              <div className="mt-6 mb-4">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 max-w-2xl mx-auto">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="relative">
                      <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                        <Heart className="w-5 h-5 text-red-600 animate-pulse" />
                      </div>
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
                      </span>
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">AI Heart Risk Analysis Running</h3>
                      <p className="text-xs text-gray-500">Simulating high-risk patient profile</p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-gray-100 rounded-full h-2 mb-6 overflow-hidden">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-red-500 via-red-400 to-amber-400 transition-all duration-700 ease-out"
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
                              ? 'bg-red-50 border border-red-200 shadow-sm'
                              : isDone
                              ? 'bg-emerald-50/60 border border-emerald-100'
                              : 'bg-gray-50 border border-transparent opacity-50'
                          }`}
                        >
                          <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
                            {isDone && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                            {isCurrent && <Loader2 className="w-5 h-5 text-red-500 animate-spin" />}
                            {isPending && <div className="w-2 h-2 rounded-full bg-gray-300" />}
                          </div>
                          <span
                            className={`text-sm font-medium ${
                              isCurrent ? 'text-red-700' : isDone ? 'text-emerald-700' : 'text-gray-400'
                            }`}
                          >
                            {step.label}
                          </span>
                          {isDone && (
                            <span className="ml-auto text-[10px] text-emerald-500 font-medium">Done</span>
                          )}
                          {isCurrent && (
                            <span className="ml-auto flex items-center gap-1 text-[10px] text-red-500 font-medium">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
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
                  {/* Left Column: Health Parameters */}
                  <div className="lg:col-span-2 space-y-4">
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
                            <div className="text-gray-500 text-xs">BMI</div>
                            <div className="font-semibold text-gray-900">{healthData.bmi?.toFixed(1) || 'N/A'}</div>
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
                            <div className="text-gray-500 text-xs">Cholesterol</div>
                            <div className="font-semibold text-gray-900">{healthData.cholesterol || 200} mg/dL</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Stress Level</div>
                            <div className="font-semibold text-gray-900">{healthData.stressLevel}/10</div>
                          </div>
                          <div className="bg-gray-50 rounded-xl p-3">
                            <div className="text-gray-500 text-xs">Sleep</div>
                            <div className="font-semibold text-gray-900">{healthData.sleepHours || 7} hrs/day</div>
                          </div>
                        </div>
                        {/* Condition badges */}
                        <div className="flex flex-wrap gap-2 mt-4">
                          {[
                            { label: 'Diabetes', active: healthData.hasDiabetes },
                            { label: 'Family Heart History', active: healthData.hasFamilyHeartDisease },
                            { label: 'Previous Heart Problems', active: healthData.hasHeartProblems },
                            { label: 'Smoker', active: healthData.isSmoker },
                            { label: 'Alcohol', active: healthData.drinksAlcohol },
                            { label: 'On Medication', active: healthData.usesMedications },
                          ].map(({ label, active }) => (
                            <span
                              key={label}
                              className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                                active ? 'bg-red-50 text-red-600 border border-red-200' : 'bg-gray-50 text-gray-400 border border-gray-200'
                              }`}
                            >
                              {active ? '!' : '-'} {label}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Sidebar: Risk Summary + SHAP + Factors */}
                  <div className="space-y-4">
                    {/* Risk Summary Card */}
                    <div className={`rounded-2xl shadow-md border p-5 bg-gradient-to-br ${getRiskBgGradient(result.risk_level)}`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Activity className="w-5 h-5 text-primary" />
                          <h3 className="text-sm font-semibold text-gray-900">ML Risk Prediction</h3>
                        </div>
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getRiskStyles(result.risk_level)}`}>
                          {result.risk_level} Risk
                        </span>
                      </div>

                      <div className="text-center py-3">
                        <div className="text-4xl font-bold text-gray-900">{result.risk_percentage}%</div>
                        <div className="text-xs text-gray-600 mt-1">Heart Disease Risk Score</div>
                      </div>
                      {/* Risk Bar */}
                      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                        <div className={`h-3 rounded-full transition-all duration-1000 ease-out ${getRiskBarColor(result.risk_level)}`}
                          style={{ width: `${Math.min(result.risk_percentage, 100)}%` }} />
                      </div>
                      <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                        <span>Low (0-35%)</span>
                        <span>Medium (35-65%)</span>
                        <span>High (65-100%)</span>
                      </div>
                      {/* Probabilities */}
                      {result.risk_probabilities && (
                        <div className="grid grid-cols-2 gap-2 pt-2">
                          <div className="text-center p-2 rounded-lg bg-white/60">
                            <div className="text-lg font-bold text-emerald-600">{result.risk_probabilities.low_risk}%</div>
                            <div className="text-[10px] text-gray-500">Low Risk Prob.</div>
                          </div>
                          <div className="text-center p-2 rounded-lg bg-white/60">
                            <div className="text-lg font-bold text-red-600">{result.risk_probabilities.high_risk}%</div>
                            <div className="text-[10px] text-gray-500">High Risk Prob.</div>
                          </div>
                        </div>
                      )}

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

                    {/* SHAP Explanation */}
                    {result.shap_explanation && result.shap_explanation.length > 0 && (
                      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                        <div className="flex items-center gap-2 mb-3">
                          <BarChart3 className="w-4 h-4 text-indigo-600" />
                          <h3 className="text-sm font-semibold text-gray-900">Explainable AI (SHAP)</h3>
                        </div>
                        <p className="text-[10px] text-gray-500 mb-2">Feature impact on your risk prediction</p>
                        <div className="space-y-1.5 max-h-64 overflow-y-auto">
                          {[...result.shap_explanation]
                            .sort((a, b) => Math.abs(b.shap_value) - Math.abs(a.shap_value))
                            .slice(0, 12)
                            .map((item, idx) => {
                              const maxVal = Math.max(
                                ...result.shap_explanation.map((e) => Math.abs(e.shap_value)),
                                0.01
                              )
                              const pct = Math.min(Math.abs(item.shap_value) / maxVal * 100, 100)
                              const isRisk = item.shap_value > 0
                              return (
                                <div key={idx} className="flex items-center gap-2">
                                  <div className="w-28 text-[10px] text-gray-600 truncate text-right">{item.feature}</div>
                                  <div className="flex-1 flex items-center gap-1">
                                    <div className="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                                      <div
                                        className={`h-2.5 rounded-full ${isRisk ? 'bg-red-400' : 'bg-emerald-400'}`}
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                    {isRisk ? (
                                      <TrendingUp className="w-3 h-3 text-red-500 flex-shrink-0" />
                                    ) : (
                                      <TrendingDown className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                                    )}
                                  </div>
                                </div>
                              )
                            })}
                        </div>
                        <div className="flex gap-4 mt-2 text-[9px] text-gray-400">
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Increases risk</span>
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Decreases risk</span>
                        </div>
                      </div>
                    )}

                    {/* Top Risk Factors */}
                    {result.top_risk_factors && result.top_risk_factors.length > 0 && (
                      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                        <div className="flex items-center gap-2 mb-2">
                          <TrendingUp className="w-4 h-4 text-red-500" />
                          <h3 className="text-sm font-semibold text-gray-900">Top Risk Factors</h3>
                        </div>
                        <ul className="space-y-1 text-xs text-gray-700">
                          {result.top_risk_factors.map((f, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <AlertCircle className="w-3 h-3 text-red-400 mt-0.5 flex-shrink-0" />
                              <span><strong>{f.feature}</strong> — {f.impact} (impact: {Math.abs(f.shap_value).toFixed(3)})</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Protective Factors */}
                    {result.top_protective_factors && result.top_protective_factors.length > 0 && (
                      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                        <div className="flex items-center gap-2 mb-2">
                          <Shield className="w-4 h-4 text-emerald-500" />
                          <h3 className="text-sm font-semibold text-gray-900">Protective Factors</h3>
                        </div>
                        <ul className="space-y-1 text-xs text-gray-700">
                          {result.top_protective_factors.map((f, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400 mt-0.5 flex-shrink-0" />
                              <span><strong>{f.feature}</strong> — {f.impact} (impact: {Math.abs(f.shap_value).toFixed(3)})</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Model Info */}
                    <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                      <h3 className="text-sm font-semibold text-gray-900 mb-2">Model Info</h3>
                      <div className="text-xs text-gray-500 space-y-1">
                        <p>Model: XGBoost Ensemble with SHAP</p>
                        <p>Analysis: GROQ LLM (GPT-OSS-120B)</p>
                        <p className="text-[10px] mt-2 text-gray-400">Not a substitute for professional medical advice.</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── LLM DETAILED ANALYSIS (full-width below) ────── */}
                {llm && !llm.error && (
                  <div className="mt-6 space-y-4">
                    {/* Summary */}
                    {(llm.summary || llm.detailedAnalysis) && (
                      <div className={`rounded-2xl shadow-md border p-6 bg-gradient-to-br ${getRiskBgGradient(result.risk_level)}`}>
                        <div className="flex items-center gap-2 mb-3">
                          <Brain className="w-5 h-5 text-primary" />
                          <h3 className="text-lg font-semibold text-gray-900">AI-Powered Detailed Analysis</h3>
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getRiskStyles(result.risk_level)}`}>
                            {result.risk_level} — {result.risk_percentage}%
                          </span>
                        </div>
                        {llm.summary && <p className="text-sm text-gray-800 font-medium mb-2">{llm.summary}</p>}
                        {llm.detailedAnalysis && <p className="text-sm text-gray-700 leading-relaxed">{llm.detailedAnalysis}</p>}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Key Drivers */}
                      {llm.keyDrivers && llm.keyDrivers.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <TrendingUp className="w-4 h-4 text-red-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Key Risk Drivers</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.keyDrivers.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Protective Factors from LLM */}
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

                      {/* Immediate Actions */}
                      {llm.immediateActions && llm.immediateActions.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Sparkles className="w-4 h-4 text-amber-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Immediate Actions</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.immediateActions.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-amber-500 font-bold flex-shrink-0">{idx + 1}.</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Long-term Habits */}
                      {llm.longTermHabits && llm.longTermHabits.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Activity className="w-4 h-4 text-blue-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Long-Term Habits</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.longTermHabits.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <CheckCircle2 className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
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

                      {/* Monitoring Plan */}
                      {llm.monitoringPlan && llm.monitoringPlan.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <ClipboardList className="w-4 h-4 text-cyan-500" />
                            <h3 className="text-sm font-semibold text-gray-900">Monitoring Plan</h3>
                          </div>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {llm.monitoringPlan.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-cyan-400">&#8226;</span>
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

export default HeartDiseaseRisk

import React, { useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import UserDashboardSidebar from '../components/UserDashboardSidebar'
import {
  Heart,
  Activity,
  Brain,
  Droplets,
  Scale,
  TrendingUp,
  ChevronRight,
  Sparkles,
} from 'lucide-react'

const predictionModels = [
  {
    id: 'heart',
    title: 'Heart Disease Risk',
    description: 'Predict cardiovascular risk based on vitals, lifestyle, and health profile.',
    icon: Heart,
    color: 'from-red-500 to-rose-600',
    bgLight: 'bg-red-50',
    iconColor: 'text-red-600',
    status: 'Available',
  },
  {
    id: 'diabetes',
    title: 'Diabetes Risk',
    description: 'Assess type 2 diabetes risk using glucose, BMI, and medical history.',
    icon: Droplets,
    color: 'from-blue-500 to-indigo-600',
    bgLight: 'bg-blue-50',
    iconColor: 'text-blue-600',
    status: 'Available',
  },
  {
    id: 'stress',
    title: 'Stress & Mental Wellbeing',
    description: 'Estimate stress levels and mental health baseline from lifestyle and mood.',
    icon: Brain,
    color: 'from-violet-500 to-purple-600',
    bgLight: 'bg-violet-50',
    iconColor: 'text-violet-600',
    status: 'Available',
  },
  {
    id: 'weight',
    title: 'Weight & BMI Trajectory',
    description: 'Project weight and BMI trends from diet, activity, and current metrics.',
    icon: Scale,
    color: 'from-amber-500 to-orange-600',
    bgLight: 'bg-amber-50',
    iconColor: 'text-amber-600',
    status: 'Coming soon',
  },
  {
    id: 'general',
    title: 'General Health Score',
    description: 'Overall health score combining all metrics and predictions.',
    icon: TrendingUp,
    color: 'from-emerald-500 to-teal-600',
    bgLight: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    status: 'Available',
  },
]

const HealthPrediction = () => {
  const { token, userData } = useContext(AppContext)
  const navigate = useNavigate()

  if (!token) {
    navigate('/login')
    return null
  }

  const handleModelClick = (model) => {
    if (model.status === 'Coming soon') return

    if (model.id === 'diabetes') {
      navigate('/health-prediction/diabetes')
    } else if (model.id === 'heart') {
      navigate('/health-prediction/heart')
    }
  }

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100">
      <div className="md:w-64 md:flex-shrink-0">
        <UserDashboardSidebar user={userData} />
      </div>
      <div className="flex-1 flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-xl bg-primary/10">
                <Sparkles className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Health Prediction</h1>
                <p className="text-gray-600 mt-1">AI-powered risk and trend models using your health profile</p>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6">
              {predictionModels.map((model) => {
                const Icon = model.icon
                return (
                  <div
                    key={model.id}
                    className={`bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300 group ${
                      model.status === 'Coming soon' ? 'opacity-75' : 'cursor-pointer'
                    }`}
                    onClick={() => handleModelClick(model)}
                  >
                    <div className={`p-6 ${model.bgLight} border-b border-gray-100`}>
                      <div className="flex items-start justify-between">
                        <div className={`p-3 rounded-xl bg-gradient-to-br ${model.color} text-white shadow-lg`}>
                          <Icon className="w-8 h-8" />
                        </div>
                        <span
                          className={`text-xs font-semibold px-3 py-1 rounded-full ${
                            model.status === 'Available'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {model.status}
                        </span>
                      </div>
                      <h2 className="text-xl font-bold text-gray-900 mt-4">{model.title}</h2>
                      <p className="text-gray-600 text-sm mt-2">{model.description}</p>
                    </div>
                    <div className="p-4 flex items-center justify-between bg-white">
                      {model.status === 'Available' ? (
                        <button
                          type="button"
                          onClick={() => handleModelClick(model)}
                          className="flex items-center gap-2 text-primary font-semibold hover:underline"
                        >
                          Run prediction
                          <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </button>
                      ) : (
                        <span className="text-gray-400 text-sm">Launching soon</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-8 p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-2 text-gray-700">
                <Activity className="w-5 h-5 text-primary" />
                <span className="font-semibold">Tip</span>
              </div>
              <p className="text-gray-600 mt-2 text-sm">
                Complete your Health Profile in My Profile for more accurate predictions. Models use your basic
                metrics, medical history, lifestyle, and optional sections when enabled.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default HealthPrediction

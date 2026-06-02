import React from 'react'
import { Heart, Wind, Battery, Activity } from 'lucide-react'

const MetricCard = ({ icon: Icon, label, value, unit, status, gradient }) => (
  <div className={`bg-gradient-to-br ${gradient} rounded-lg shadow-lg p-5 text-white`}>
    <div className="flex justify-between items-start">
      <div>
        <p className="text-sm font-semibold text-white/80">{label}</p>
        <p className="text-2xl font-bold mt-1">
          {value ?? '—'}
          <span className="text-lg font-normal opacity-90"> {unit}</span>
        </p>
        {status && <p className="text-xs mt-1 opacity-90">{status}</p>}
      </div>
      <div className="p-2 rounded-lg bg-white/20">
        <Icon className="w-6 h-6" />
      </div>
    </div>
  </div>
)

export default function WatchLiveMetrics({ healthData, healthSummary }) {
  const hr = healthData?.heartRate ?? 0
  const stress = healthData?.stressLevel ?? 0
  const battery = healthData?.battery ?? 0
  const bp = healthData?.bloodPressure ?? { systolic: 0, diastolic: 0 }

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          icon={Heart}
          label="Heart Rate"
          value={hr}
          unit="bpm"
          status={healthSummary?.summary?.heartRate?.status}
          gradient="from-red-400 to-red-600"
        />
        <MetricCard
          icon={Wind}
          label="Stress Level"
          value={stress}
          unit=""
          status={healthSummary?.summary?.stressLevel?.status}
          gradient="from-amber-400 to-amber-600"
        />
        <MetricCard
          icon={Battery}
          label="Battery"
          value={battery}
          unit="%"
          gradient="from-green-400 to-green-600"
        />
      </div>
      <div className="mt-4">
        <div className="bg-white rounded-lg shadow-md p-5 border border-gray-100">
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-gray-800">Blood Pressure</h3>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-gray-900">{bp.systolic ?? '—'}</span>
            <span className="text-gray-400">/</span>
            <span className="text-2xl font-bold text-gray-900">{bp.diastolic ?? '—'}</span>
            <span className="text-gray-500 text-sm">mmHg</span>
          </div>
          {healthSummary?.summary?.bloodPressure?.status && (
            <p className="text-sm text-gray-600 mt-1">Status: {healthSummary.summary.bloodPressure.status}</p>
          )}
        </div>
      </div>
    </>
  )
}

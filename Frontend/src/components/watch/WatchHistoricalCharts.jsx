import React, { useState, useEffect } from 'react'
import { AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { Calendar, BarChart3, Loader2 } from 'lucide-react'
import { getHistoricalData, getAnalytics } from '../../services/iotWatchApi'

const METRICS = [
  { key: 'heartRate', label: 'Heart Rate', unit: 'bpm' },
  { key: 'bloodPressure', label: 'Blood Pressure', unit: 'mmHg' },
  { key: 'stress', label: 'Stress Level', unit: '' },
  { key: 'battery', label: 'Battery', unit: '%' },
]

function prepareChartData(historicalData, selectedMetric) {
  if (!historicalData?.data?.length) return []
  const slice = historicalData.data.slice(-50)

  return slice.map((entry) => {
    const time = entry.Time || entry.Date || ''
    if (selectedMetric === 'heartRate') {
      return { time, value: parseInt(entry.BPM, 10), name: time }
    }
    if (selectedMetric === 'bloodPressure') {
      return {
        time,
        systolic: parseInt(entry.Systolic, 10),
        diastolic: parseInt(entry.Diastolic, 10),
        name: time,
      }
    }
    if (selectedMetric === 'stress') {
      return { time, value: parseInt(entry.StressLevel, 10), name: time }
    }
    if (selectedMetric === 'battery') {
      return { time, value: parseInt(entry.Level_Percent, 10), name: time }
    }
    return { time, value: 0, name: time }
  })
}

export default function WatchHistoricalCharts() {
  const [metric, setMetric] = useState('heartRate')
  const [days, setDays] = useState(7)
  const [historicalData, setHistoricalData] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      getHistoricalData(metric, days),
      getAnalytics(metric, days),
    ])
      .then(([hist, anal]) => {
        if (!cancelled) {
          setHistoricalData(hist)
          setAnalytics(anal)
        }
      })
      .catch((err) => {
        if (!cancelled) setError('Failed to load historical data. Is the Backend running?')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [metric, days])

  const chartData = prepareChartData(historicalData, metric)
  const currentMetric = METRICS.find((m) => m.key === metric)

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          Historical data
        </h2>
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Metric:</span>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary focus:border-primary"
            >
              {METRICS.map((m) => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-500" />
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary focus:border-primary"
            >
              <option value={1}>Last 24 hours</option>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12 text-gray-500">
          <Loader2 className="w-8 h-8 animate-spin mr-2" />
          Loading data...
        </div>
      )}

      {error && (
        <div className="py-8 text-center text-red-600 text-sm">{error}</div>
      )}

      {!loading && !error && chartData.length > 0 && (
        <>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {metric === 'bloodPressure' ? (
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="time" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }}
                    formatter={(value) => [`${value} mmHg`, '']}
                  />
                  <Line type="monotone" dataKey="systolic" stroke="#ef4444" name="Systolic" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="diastolic" stroke="#3b82f6" name="Diastolic" strokeWidth={2} dot={false} />
                </LineChart>
              ) : (
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="watchGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#5f6fff" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#5f6fff" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="time" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }}
                    formatter={(value) => [`${value} ${currentMetric?.unit || ''}`.trim(), currentMetric?.label]}
                  />
                  <Area type="monotone" dataKey="value" stroke="#5f6fff" fill="url(#watchGrad)" strokeWidth={2} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>

          {analytics?.analytics && (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {['min', 'max', 'average', 'latest']
                .filter((key) => analytics.analytics[key] !== undefined)
                .map((key) => (
                  <div key={key} className="bg-gray-50 rounded-lg p-3 text-center">
                    <p className="text-xs text-gray-500 capitalize">{key}</p>
                    <p className="font-bold text-gray-900">
                      {analytics.analytics[key]}
                      <span className="text-sm font-normal text-gray-600"> {analytics.analytics.unit || ''}</span>
                    </p>
                  </div>
                ))}
            </div>
          )}
        </>
      )}

      {!loading && !error && chartData.length === 0 && (
        <p className="py-8 text-center text-gray-500 text-sm">No historical data yet. Keep your watch connected.</p>
      )}
    </div>
  )
}

import React, { useState, useEffect } from 'react'
import { RefreshCw, Power, Bluetooth, BarChart3, Loader2 } from 'lucide-react'
import { getHealthData, getHealthSummary, disconnectDevice } from '../../services/iotWatchApi'
import { startPolling, stopPolling } from '../../services/iotWatchSocket'
import WatchLiveMetrics from './WatchLiveMetrics'
import WatchHistoricalCharts from './WatchHistoricalCharts'

const defaultHealthData = {
  heartRate: 0,
  bloodPressure: { systolic: 0, diastolic: 0 },
  stressLevel: 0,
  battery: 0,
  timestamp: new Date().toISOString(),
}

export default function WatchLiveDashboardCard({ device, onDisconnect }) {
  const [healthData, setHealthData] = useState(defaultHealthData)
  const [healthSummary, setHealthSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [connected, setConnected] = useState(false)
  const [lastUpdate, setLastUpdate] = useState(null)
  const [showHistory, setShowHistory] = useState(false)

  useEffect(() => {
    let cancelled = false
    setConnected(true)

    const load = async () => {
      try {
        const [data, summary] = await Promise.all([getHealthData(), getHealthSummary()])
        if (!cancelled) {
          setHealthData(data)
          setHealthSummary(summary)
          setLastUpdate(new Date())
        }
      } catch (err) {
        if (!cancelled) setHealthData(defaultHealthData)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()

    startPolling(
      (data, summary) => {
        if (!cancelled) {
          setHealthData(data)
          setLastUpdate(new Date())
          if (summary) setHealthSummary(summary)
        }
      },
      () => { if (!cancelled) setConnected(true) },
      () => { if (!cancelled) setConnected(false) }
    )

    return () => {
      cancelled = true
      stopPolling()
    }
  }, [])

  const handleRefresh = async () => {
    setLoading(true)
    try {
      const [data, summary] = await Promise.all([getHealthData(), getHealthSummary()])
      setHealthData(data)
      setHealthSummary(summary)
      setLastUpdate(new Date())
    } finally {
      setLoading(false)
    }
  }

  const handleDisconnect = async () => {
    try {
      await disconnectDevice()
    } catch (e) {}
    localStorage.removeItem('selectedWatch')
    stopPolling()
    onDisconnect()
  }

  if (loading && !healthSummary && !healthData?.timestamp) {
    return (
      <div className="bg-white rounded-lg shadow-md p-8 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
        <p className="text-gray-600">Loading health data from watch...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Bluetooth className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-800">Live from watch</h2>
              <p className="text-sm text-gray-600">
                {device?.name || 'Unknown'} ·{' '}
                <span className={`inline-flex items-center gap-1 ${connected ? 'text-green-600' : 'text-gray-500'}`}>
                  <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-gray-400'}`} />
                  {connected ? 'Live' : 'Offline'}
                </span>
                {lastUpdate && (
                  <span className="text-gray-400 text-xs ml-1">
                    · Updated {lastUpdate.toLocaleTimeString()}
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-sm font-medium"
            >
              <BarChart3 className="w-4 h-4" />
              {showHistory ? 'Live data' : 'Historical'}
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 text-sm font-medium disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-sm font-medium"
            >
              <Power className="w-4 h-4" />
              Disconnect
            </button>
          </div>
        </div>
      </div>

      {showHistory ? (
        <WatchHistoricalCharts />
      ) : (
        <WatchLiveMetrics healthData={healthData} healthSummary={healthSummary} />
      )}

      <p className="text-xs text-gray-500">
        Data from your <strong>{device?.name}</strong> via Backend. Timestamp: {new Date(healthData.timestamp).toLocaleString()}
      </p>
    </div>
  )
}

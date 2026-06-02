import React, { useState, useEffect } from 'react'
import { Watch, Loader2, Check, ArrowLeft, Search } from 'lucide-react'
import { scanDevices, connectDevice } from '../../services/iotWatchApi'

export default function DeviceSelectorCard({ onSelect, onBack }) {
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [connecting, setConnecting] = useState(null)

  const scan = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await scanDevices()
      if (res.success && res.devices?.length > 0) {
        setDevices(res.devices)
      } else {
        setError('No smartwatches found. Ensure the watch is on and nearby.')
      }
    } catch (err) {
      setError('Scan failed. Is the Backend running?')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    scan()
  }, [])

  const handleSelect = async (device) => {
    setConnecting(device.address)
    try {
      const res = await connectDevice(device.address, device.name)
      if (res.success) {
        localStorage.setItem('selectedWatch', JSON.stringify(device))
        onSelect(device)
      } else {
        setError(res.error || 'Connection failed')
        setConnecting(null)
      }
    } catch (err) {
      setError('Connection failed. Try again.')
      setConnecting(null)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Watch className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-800">Select device</h2>
            <p className="text-sm text-gray-600">Available smartwatches</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-gray-600 hover:text-gray-900 text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-3 py-8 justify-center text-gray-500">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span>Scanning for devices...</span>
        </div>
      ) : error && devices.length === 0 ? (
        <div className="space-y-3 py-4">
          <p className="text-red-600 text-sm">{error}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={scan}
              className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium bg-primary text-white hover:bg-primary/90"
            >
              <Search className="w-4 h-4" />
              Scan again
            </button>
            <button type="button" onClick={onBack} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">
              Back to setup
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-gray-600">Found {devices.length} device{devices.length !== 1 ? 's' : ''}</p>
          <div className="grid gap-2">
            {devices.map((d) => (
              <button
                key={d.address}
                type="button"
                onClick={() => !connecting && handleSelect(d)}
                disabled={!!connecting}
                className={`flex items-center justify-between p-4 rounded-lg border-2 text-left transition-colors ${
                  connecting === d.address
                    ? 'border-primary bg-primary/5'
                    : 'border-gray-200 hover:border-primary/50 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Watch className="w-5 h-5 text-gray-400" />
                  <div>
                    <p className="font-semibold text-gray-800">{d.name}</p>
                    <p className="text-xs text-gray-500">{d.address}</p>
                  </div>
                </div>
                {connecting === d.address && <Loader2 className="w-5 h-5 text-primary animate-spin" />}
                {connecting && connecting !== d.address && <span className="text-gray-400 text-sm">—</span>}
                {!connecting && <Check className="w-5 h-5 text-gray-300" />}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={scan}
            className="flex items-center gap-2 text-sm text-gray-600 hover:text-primary mt-2"
          >
            <Search className="w-4 h-4" />
            Search again
          </button>
        </div>
      )}
    </div>
  )
}

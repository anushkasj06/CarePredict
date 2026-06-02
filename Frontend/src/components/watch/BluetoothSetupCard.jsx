import React, { useState } from 'react'
import { Bluetooth, Loader2 } from 'lucide-react'

export default function BluetoothSetupCard({ onComplete }) {
  const [status, setStatus] = useState('initial')
  const [error, setError] = useState(null)

  const handleEnable = async () => {
    setStatus('enabling')
    setError(null)
    try {
      if (!navigator.bluetooth) {
        setError('Bluetooth is not supported in this browser. Use Chrome, Edge, or Opera.')
        setStatus('error')
        return
      }
      const available = await navigator.bluetooth.getAvailability()
      if (!available) {
        setError('Bluetooth is not available on this device.')
        setStatus('error')
        return
      }
      setStatus('enabled')
      setTimeout(() => onComplete(), 1200)
    } catch (err) {
      setError(err.message || 'Failed to enable Bluetooth')
      setStatus('error')
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-lg bg-primary/10">
          <Bluetooth className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-800">Bluetooth Setup</h2>
          <p className="text-sm text-gray-600">Connect your smartwatch</p>
        </div>
      </div>

      {status === 'initial' && (
        <div className="space-y-4">
          <p className="text-gray-600 text-sm">
            Enable Bluetooth so we can find your smartwatch. Keep the watch nearby and discoverable.
          </p>
          <button
            type="button"
            onClick={handleEnable}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium bg-primary text-white hover:bg-primary/90 transition-colors"
          >
            <Bluetooth className="w-4 h-4" />
            Enable Bluetooth
          </button>
        </div>
      )}

      {status === 'enabling' && (
        <div className="flex items-center gap-3 py-4">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
          <p className="text-gray-600">Enabling Bluetooth...</p>
        </div>
      )}

      {status === 'enabled' && (
        <div className="flex items-center gap-3 py-4">
          <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-600 font-bold">✓</div>
          <p className="text-gray-600">Bluetooth enabled. Opening device list...</p>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-3">
          <p className="text-red-600 text-sm">{error}</p>
          <button
            type="button"
            onClick={handleEnable}
            className="px-4 py-2 rounded-lg font-medium border border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            Try Again
          </button>
        </div>
      )}

      <ul className="mt-4 pt-4 border-t border-gray-100 text-xs text-gray-500 space-y-1">
        <li>• Bluetooth enabled on your device</li>
        <li>• Smartwatch on and nearby</li>
        <li>• Watch in discoverable mode</li>
      </ul>
    </div>
  )
}

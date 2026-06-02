import React, { useState } from 'react';
import { FaBluetooth, FaSpinner } from 'react-icons/fa';
import '../styles/BluetoothSetup.css';

function BluetoothSetup({ onComplete }) {
  const [bluetoothStatus, setBluetoothStatus] = useState('initial');
  const [error, setError] = useState(null);

  const handleEnableBluetooth = async () => {
    setBluetoothStatus('enabling');
    setError(null);

    try {
      // Check if Bluetooth is supported
      if (!navigator.bluetooth) {
        setError('Bluetooth API not supported on this browser. Please use Chrome, Edge, or Opera.');
        setBluetoothStatus('error');
        return;
      }

      // Check if Bluetooth is available
      const available = await navigator.bluetooth.getAvailability();
      
      if (!available) {
        setError('Bluetooth is not available on this device.');
        setBluetoothStatus('error');
        return;
      }

      setBluetoothStatus('enabled');
      
      // Proceed to device scanning after a moment
      setTimeout(() => {
        onComplete();
      }, 1500);
    } catch (err) {
      console.error('Bluetooth error:', err);
      setError(err.message || 'Failed to enable Bluetooth');
      setBluetoothStatus('error');
    }
  };

  return (
    <div className="bluetooth-setup">
      <div className="setup-container">
        <div className="setup-header">
          <FaBluetooth className="setup-icon" />
          <h1>Bluetooth Setup</h1>
          <p>Connect your smartwatch device</p>
        </div>

        <div className="setup-content">
          {bluetoothStatus === 'initial' && (
            <div className="setup-step initial">
              <div className="step-description">
                <h2>Step 1: Enable Bluetooth</h2>
                <p>
                  To connect your smartwatch, please enable Bluetooth on your device. 
                  Make sure your watch is nearby and discoverable.
                </p>
              </div>
              <button 
                className="btn btn-primary btn-large"
                onClick={handleEnableBluetooth}
              >
                <FaBluetooth /> Enable Bluetooth
              </button>
            </div>
          )}

          {bluetoothStatus === 'enabling' && (
            <div className="setup-step enabling">
              <FaSpinner className="spinner" />
              <h2>Enabling Bluetooth...</h2>
              <p>Please wait while we initialize Bluetooth connection</p>
            </div>
          )}

          {bluetoothStatus === 'enabled' && (
            <div className="setup-step enabled">
              <div className="success-message">
                <div className="check-mark">✓</div>
                <h2>Bluetooth Enabled</h2>
                <p>Bluetooth is now active. Scanning for available devices...</p>
              </div>
              <FaSpinner className="spinner" />
            </div>
          )}

          {bluetoothStatus === 'error' && (
            <div className="setup-step error">
              <div className="error-message">
                <p className="error-icon">⚠️</p>
                <h2>Bluetooth Error</h2>
                <p>{error}</p>
              </div>
              <button 
                className="btn btn-primary"
                onClick={handleEnableBluetooth}
              >
                Try Again
              </button>
            </div>
          )}
        </div>

        <div className="setup-footer">
          <h3>Requirements:</h3>
          <ul>
            <li>✓ Bluetooth enabled on your device</li>
            <li>✓ Smartwatch powered on and nearby</li>
            <li>✓ Watch is in discoverable mode</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default BluetoothSetup;

import React, { useState, useEffect } from 'react';
import { FaSearch, FaSpinner, FaCheck, FaSync, FaClock } from 'react-icons/fa';
import '../styles/DeviceSelector.css';
import axios from 'axios';

function DeviceSelector({ onSelect, onBack }) {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    scanForDevices();
  }, []);

  const scanForDevices = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await axios.get('http://localhost:4000/api/iot/devices/scan');
      
      if (response.data.success && response.data.devices.length > 0) {
        setDevices(response.data.devices);
      } else {
        setError('No smartwatch devices found. Please make sure your watch is powered on and nearby.');
      }
    } catch (err) {
      console.error('Error scanning devices:', err);
      setError('Failed to scan for devices. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDevice = async (device) => {
    setSelectedDevice(device);
    setConnecting(true);
    
    try {
      const response = await axios.post('http://localhost:4000/api/iot/devices/connect', {
        address: device.address,
        name: device.name
      });
      
      if (response.data.success) {
        // Store device info in localStorage
        localStorage.setItem('selectedWatch', JSON.stringify(device));
        
        // Proceed to dashboard after a moment
        setTimeout(() => {
          onSelect(device);
        }, 1500);
      } else {
        setError('Failed to connect to device: ' + response.data.error);
        setConnecting(false);
        setSelectedDevice(null);
      }
    } catch (err) {
      console.error('Error connecting to device:', err);
      setError('Connection failed. Please try again.');
      setConnecting(false);
      setSelectedDevice(null);
    }
  };

  return (
    <div className="device-selector">
      <div className="selector-container">
        <div className="selector-header">
          <div className="header-content">
            <FaClock className="header-icon" />
            <div>
              <h1>Select Your Device</h1>
              <p>Available Smartwatches</p>
            </div>
          </div>
          <button className="btn-back" onClick={onBack} title="Go back">
            ← Back
          </button>
        </div>

        {loading ? (
          <div className="loading-state">
            <FaSpinner className="spinner" />
            <h2>Scanning for devices...</h2>
            <p>Please wait while we search for available smartwatches</p>
          </div>
        ) : error && devices.length === 0 ? (
          <div className="error-state">
            <div className="error-icon">⚠️</div>
            <h2>No Devices Found</h2>
            <p>{error}</p>
            <div className="button-group">
              <button className="btn btn-primary" onClick={scanForDevices}>
                <FaSync /> Scan Again
              </button>
              <button className="btn btn-secondary" onClick={onBack}>
                Back to Setup
              </button>
            </div>
          </div>
        ) : (
          <div className="devices-list">
            {devices.length > 0 && (
              <>
                <h2>Found {devices.length} Device{devices.length > 1 ? 's' : ''}</h2>
                <div className="devices-grid">
                  {devices.map((device, index) => (
                    <div
                      key={index}
                      className={`device-card ${selectedDevice?.address === device.address ? 'selected' : ''}`}
                      onClick={() => !connecting && handleSelectDevice(device)}
                    >
                      <div className="device-header">
                        <FaClock className="device-icon" />
                        {selectedDevice?.address === device.address && connecting && (
                          <FaSpinner className="connecting-spinner" />
                        )}
                        {selectedDevice?.address === device.address && !connecting && (
                          <FaCheck className="check-icon" />
                        )}
                      </div>
                      
                      <div className="device-info">
                        <h3>{device.name}</h3>  
                        <p className="device-address">{device.address}</p>
                        <span className="device-type">{device.type}</span>
                      </div>

                      {selectedDevice?.address === device.address && connecting && (
                        <div className="connecting-status">
                          <p>Connecting...</p>
                        </div>
                      )}

                      {selectedDevice?.address === device.address && !connecting && (
                        <div className="connected-status">
                          <p>✓ Connected</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {!connecting && (
              <div className="scan-footer">
                <button className="btn btn-secondary" onClick={scanForDevices}>
                  <FaSearch /> Search Again
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default DeviceSelector;

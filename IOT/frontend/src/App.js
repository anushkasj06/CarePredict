import React, { useState, useEffect } from 'react';
import { FaHeartbeat } from 'react-icons/fa';
import BluetoothSetup from './components/BluetoothSetup';
import DeviceSelector from './components/DeviceSelector';
import Dashboard from './components/Dashboard';
import './App.css';

function App() {
  const [appState, setAppState] = useState('setup'); // setup, deviceSelection, dashboard
  const [selectedDevice, setSelectedDevice] = useState(null);

  useEffect(() => {
    // Check if device is already saved in localStorage
    const savedDevice = localStorage.getItem('selectedWatch');
    if (savedDevice) {
      try {
        const device = JSON.parse(savedDevice);
        setSelectedDevice(device);
        setAppState('dashboard');
      } catch (error) {
        console.error('Error parsing saved device:', error);
        localStorage.removeItem('selectedWatch');
      }
    }
  }, []);

  const handleBluetoothSetupComplete = () => {
    setAppState('deviceSelection');
  };

  const handleDeviceSelected = (device) => {
    setSelectedDevice(device);
    setAppState('dashboard');
  };

  const handleDisconnect = () => {
    setSelectedDevice(null);
    localStorage.removeItem('selectedWatch');
    setAppState('setup');
  };

  const handleBackToSetup = () => {
    setAppState('setup');
  };

  return (
    <div className="App">
      {appState === 'setup' && (
        <BluetoothSetup onComplete={handleBluetoothSetupComplete} />
      )}
      
      {appState === 'deviceSelection' && (
        <DeviceSelector 
          onSelect={handleDeviceSelected}
          onBack={handleBackToSetup}
        />
      )}
      
      {appState === 'dashboard' && selectedDevice && (
        <Dashboard 
          device={selectedDevice}
          onDisconnect={handleDisconnect}
        />
      )}
    </div>
  );
}

export default App;


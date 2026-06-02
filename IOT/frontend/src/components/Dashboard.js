import React, { useState, useEffect } from 'react';
import { FaHeartbeat, FaWind, FaSync, FaPowerOff, FaBluetooth, FaChartLine, FaBatteryFull } from 'react-icons/fa';
import HealthCard from './HealthCard';
import BloodPressureCard from './BloodPressureCard';
import HistoricalData from './HistoricalData';
import { initializeSocket, getSocket, getHealthData, getHealthSummary, updateHealthData, getHeartPrediction } from '../services/api';
import axios from 'axios';
import '../styles/Dashboard.css';

function Dashboard({ device, onDisconnect }) {
  const [healthData, setHealthData] = useState({
    heartRate: 0,
    bloodPressure: { systolic: 0, diastolic: 0 },
    stressLevel: 0,
    battery: 0,
    timestamp: new Date().toISOString()
  });

  const [healthSummary, setHealthSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionError, setPredictionError] = useState(null);
  const [cholesterolInput, setCholesterolInput] = useState(180);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        const socket = initializeSocket();

        socket.on('healthDataUpdate', (data) => {
          console.log('Health data update received:', data);
          setHealthData(data);
          setLastUpdate(new Date());

          // Refresh summary when live data arrives so status badges update
          (async () => {
            try {
              const summary = await getHealthSummary();
              setHealthSummary(summary);
            } catch (err) {
              // ignore summary refresh errors
            }
          })();
        });

        socket.on('connect', () => {
          setConnected(true);
        });

        socket.on('disconnect', () => {
          setConnected(false);
        });

        // Fetch initial data
        const data = await getHealthData();
        setHealthData(data);
        
        const summary = await getHealthSummary();
        setHealthSummary(summary);
        
        setLastUpdate(new Date());
        setLoading(false);
      } catch (error) {
        console.error('Error initializing app:', error);
        setLoading(false);
      }
    };

    initializeApp();
  }, []);

  const handleRefresh = async () => {
    try {
      setLoading(true);
      const data = await getHealthData();
      setHealthData(data);
      
      const summary = await getHealthSummary();
      setHealthSummary(summary);
      
      setLastUpdate(new Date());
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await axios.post('http://localhost:4000/api/iot/devices/disconnect');
      localStorage.removeItem('selectedWatch');
      onDisconnect();
    } catch (error) {
      console.error('Error disconnecting:', error);
    }
  };

  const handleRunPrediction = async () => {
    try {
      setPredictionLoading(true);
      setPredictionError(null);
      setPrediction(null);

      const cholValue = Number(cholesterolInput);
      if (Number.isNaN(cholValue) || cholValue <= 0) {
        setPredictionError('Please enter a valid cholesterol value.');
        setPredictionLoading(false);
        return;
      }

      const result = await getHeartPrediction(cholValue);
      if (!result.success) {
        setPredictionError(result.error || 'Prediction failed on server.');
      } else {
        setPrediction(result);
      }
    } catch (err) {
      console.error('Error running heart prediction:', err);
      setPredictionError('Unable to run prediction. Please try again.');
    } finally {
      setPredictionLoading(false);
    }
  };

  if (loading && !healthSummary) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading health data...</p>
      </div>
    );
  }

  return (
    <div className="dashboard">
      {/* Header */}
      <header className="app-header">
        <div className="header-content">
          <div className="header-title">
            <FaHeartbeat className="header-icon" />
            <div>
              <h1>Health Monitor</h1>
              <p className="connected-device">
                <FaBluetooth /> Connected to: <strong>{device?.name || 'Unknown'}</strong>
              </p>
            </div>
          </div>
          <div className="header-status">
            <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
              <span className={`status-dot ${connected ? 'connected' : 'disconnected'}`}></span>
              {connected ? 'Live' : 'Offline'}
            </div>
            {lastUpdate && (
              <p className="last-update">
                Last update: {lastUpdate.toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
        {/* Top Action Bar */}
        <div className="action-bar">
          <div className="action-buttons-left">
            <button className="btn btn-primary" onClick={handleRefresh} disabled={loading}>
              <FaSync className={loading ? 'spinning' : ''} /> Refresh
            </button>
            <button 
              className={`btn ${showHistory ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setShowHistory(!showHistory)}
            >
              <FaChartLine /> {showHistory ? 'Live Data' : 'Historical'}
            </button>
          </div>
          <button className="btn btn-danger" onClick={handleDisconnect}>
            <FaPowerOff /> Disconnect
          </button>
        </div>

        {showHistory ? (
          <HistoricalData />
        ) : (
          <>
            {/* Health Metrics Grid */}
            <div className="health-grid">
              <HealthCard
                icon={FaHeartbeat}
                title="Heart Rate"
                value={healthData.heartRate}
                unit="bpm"
                status={healthSummary?.summary?.heartRate?.status}
                color="heart"
              />

              <HealthCard
                icon={FaWind}
                title="Stress Level"
                value={healthData.stressLevel}
                unit="level"
                status={healthSummary?.summary?.stressLevel?.status}
                color="stress"
              />

              <HealthCard
                icon={FaBatteryFull}
                title="Battery"
                value={healthData.battery ?? 0}
                unit="%"
                color="battery"
              />
            </div>

            {/* Blood Pressure Card */}
            <div className="blood-pressure-section">
              <BloodPressureCard
                systolic={healthData.bloodPressure.systolic}
                diastolic={healthData.bloodPressure.diastolic}
                status={healthSummary?.summary?.bloodPressure?.status}
              />
            </div>

            {/* AI Heart Risk Prediction */}
            <div className="ai-prediction-section">
              <h3>AI Heart Risk Prediction</h3>
              <p>
                Run a personalised heart disease risk prediction using your recent
                smartwatch blood pressure and heart rate data, plus a manual
                cholesterol value.
              </p>

              <div className="ai-prediction-controls">
                <label>
                  Cholesterol (mg/dL):
                  <input
                    type="number"
                    min="50"
                    max="400"
                    value={cholesterolInput}
                    onChange={(e) => setCholesterolInput(e.target.value)}
                  />
                </label>
                <button
                  className="btn btn-primary"
                  onClick={handleRunPrediction}
                  disabled={predictionLoading}
                >
                  {predictionLoading ? 'Running...' : 'Run AI Prediction'}
                </button>
              </div>

              {predictionError && (
                <p className="error-text">{predictionError}</p>
              )}

              {prediction && prediction.prediction && (
                <div className="ai-prediction-result">
                  <div className="ai-prediction-summary">
                    <h4>
                      Risk Category: <span>{prediction.prediction.riskClass}</span>
                    </h4>
                    <p>
                      Estimated disease probability:{' '}
                      <strong>{(prediction.prediction.probability * 100).toFixed(1)}%</strong>
                    </p>
                    <p>
                      Model accuracy (train / test):{' '}
                      <strong>
                        {(prediction.model.trainAccuracy * 100).toFixed(1)}% /{' '}
                        {(prediction.model.testAccuracy * 100).toFixed(1)}%
                      </strong>
                    </p>
                  </div>

                  <div className="ai-prediction-details">
                    <h5>Inputs Used</h5>
                    <ul>
                      <li>
                        Avg Systolic BP (from watch):{' '}
                        <strong>{prediction.inputs.aggregatedFromWatch.avgSystolic.toFixed(1)} mmHg</strong>
                      </li>
                      <li>
                        Max Heart Rate (from watch):{' '}
                        <strong>{prediction.inputs.aggregatedFromWatch.maxHeartRate.toFixed(1)} bpm</strong>
                      </li>
                      <li>
                        Provided Cholesterol:{' '}
                        <strong>{prediction.inputs.user.chol} mg/dL</strong>
                      </li>
                    </ul>

                    <h5>Explainable AI (Feature Impact)</h5>
                    <table className="ai-prediction-table">
                      <thead>
                        <tr>
                          <th>Feature</th>
                          <th>Value (scaled)</th>
                          <th>SHAP Impact</th>
                        </tr>
                      </thead>
                      <tbody>
                        {prediction.prediction.features.map((f) => (
                          <tr key={f.name}>
                            <td>{f.name}</td>
                            <td>{f.value.toFixed(3)}</td>
                            <td>{f.shapValue.toFixed(3)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Data Source Info */}
            <div className="data-source-info">
              <h3>Live Data Source</h3>
              <p>
                This health data is being received in real-time from your <strong>{device?.name}</strong> smartwatch
                via Bluetooth connection.
              </p>
              <p className="timestamp">
                Data timestamp: {new Date(healthData.timestamp).toLocaleString()}
              </p>
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="app-footer">
        <p>&copy; 2026 Health Monitor. Real-time health tracking from your smartwatch.</p>
      </footer>
    </div>
  );
}

export default Dashboard;

import React, { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { FaHistory, FaChartLine, FaCalendarAlt } from 'react-icons/fa';
import '../styles/HistoricalData.css';
import axios from 'axios';

function HistoricalData() {
  const [selectedMetric, setSelectedMetric] = useState('heartRate');
  const [days, setDays] = useState(7);
  const [historicalData, setHistoricalData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const metrics = [
    { key: 'heartRate', label: 'Heart Rate', unit: 'bpm' },
    { key: 'bloodPressure', label: 'Blood Pressure', unit: 'mmHg' },
    { key: 'stress', label: 'Stress Level', unit: 'level' },
    { key: 'battery', label: 'Battery', unit: '%' }
  ];

  useEffect(() => {
    fetchData();
  }, [selectedMetric, days]);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Fetch historical data
      const histResponse = await axios.get('http://localhost:4000/api/iot/data/historical', {
        params: {
          metric: selectedMetric,
          days: days
        }
      });
      
      // Fetch analytics
      const analyticsResponse = await axios.get('http://localhost:4000/api/iot/data/analytics', {
        params: {
          metric: selectedMetric,
          days: days
        }
      });
      
      setHistoricalData(histResponse.data);
      setAnalytics(analyticsResponse.data);
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Failed to load historical data');
    } finally {
      setLoading(false);
    }
  };

  const prepareChartData = () => {
    if (!historicalData || !historicalData.data) return [];

    return historicalData.data.slice(-50).map((entry, index) => { // Last 50 entries
      const time = entry.Time || entry.Date || '';
      
      if (selectedMetric === 'heartRate') {
        return {
          time,
          value: parseInt(entry.BPM),
          timestamp: entry.Timestamp
        };
      } else if (selectedMetric === 'bloodPressure') {
        return {
          time,
          systolic: parseInt(entry.Systolic),
          diastolic: parseInt(entry.Diastolic),
          timestamp: entry.Timestamp
        };
      } else if (selectedMetric === 'stress') {
        return {
          time,
          value: parseInt(entry.StressLevel),
          timestamp: entry.Timestamp
        };
      } else if (selectedMetric === 'battery') {
        return {
          time,
          value: parseInt(entry.Level_Percent),
          timestamp: entry.Timestamp
        };
      }
      return {};
    });
  };

  const getChartComponent = () => {
    const data = prepareChartData();
    
    if (selectedMetric === 'bloodPressure') {
      return (
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" />
            <YAxis />
            <Tooltip
              contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #444' }}
              formatter={(value) => [`${value} mmHg`, selectedMetric]}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="systolic"
              stroke="#ff6b6b"
              dot={false}
              name="Systolic"
              strokeWidth={2}
            />
            <Line
              type="monotone"
              dataKey="diastolic"
              stroke="#4ecdc4"
              dot={false}
              name="Diastolic"
              strokeWidth={2}
            />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    return (
      <ResponsiveContainer width="100%" height={400}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8884d8" stopOpacity={0.8}/>
              <stop offset="95%" stopColor="#8884d8" stopOpacity={0.1}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="time" />
          <YAxis />
          <Tooltip
            contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #444' }}
            formatter={(value) => {
              const metric = metrics.find(m => m.key === selectedMetric);
              return [`${value} ${metric?.unit || ''}`, selectedMetric];
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#8884d8"
            fillOpacity={1}
            fill="url(#colorGradient)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    );
  };

  return (
    <div className="historical-data">
      <div className="data-header">
        <h2>
          <FaHistory /> Historical Data & Analytics
        </h2>
      </div>

      <div className="controls-section">
        <div className="metric-selector">
          <label>Select Metric:</label>
          <select value={selectedMetric} onChange={(e) => setSelectedMetric(e.target.value)}>
            {metrics.map(m => (
              <option key={m.key} value={m.key}>{m.label}</option>
            ))}
          </select>
        </div>

        <div className="date-range-selector">
          <label><FaCalendarAlt /> Time Period:</label>
          <select value={days} onChange={(e) => setDays(parseInt(e.target.value))}>
            <option value={1}>Last 24 Hours</option>
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="loading-data">
          <p>Loading data...</p>
        </div>
      ) : error ? (
        <div className="error-data">
          <p>{error}</p>
        </div>
      ) : historicalData && historicalData.data && historicalData.data.length > 0 ? (
        <>
          <div className="chart-section">
            <div className="chart-container">
              {getChartComponent()}
            </div>
          </div>

          {analytics && analytics.analytics && (
            <div className="analytics-section">
              <h3><FaChartLine /> Analytics</h3>
              <div className="analytics-grid">
                {analytics.analytics.min !== undefined && (
                  <>
                    <div className="stat-box">
                      <label>Minimum</label>
                      <p className="stat-value">
                        {analytics.analytics.min}
                        <span className="stat-unit">{analytics.analytics.unit}</span>
                      </p>
                    </div>
                    <div className="stat-box">
                      <label>Maximum</label>
                      <p className="stat-value">
                        {analytics.analytics.max}
                        <span className="stat-unit">{analytics.analytics.unit}</span>
                      </p>
                    </div>
                    <div className="stat-box">
                      <label>Average</label>
                      <p className="stat-value">
                        {analytics.analytics.average}
                        <span className="stat-unit">{analytics.analytics.unit}</span>
                      </p>
                    </div>
                    <div className="stat-box">
                      <label>Latest</label>
                      <p className="stat-value">
                        {analytics.analytics.latest}
                        <span className="stat-unit">{analytics.analytics.unit}</span>
                      </p>
                    </div>
                  </>
                )}
                {/* No steps-specific analytics now; only generic stats above */}
              </div>
            </div>
          )}

          <div className="data-info">
            <p>
              Showing {historicalData.count} data points from the last {days} day{days !== 1 ? 's' : ''}
            </p>
          </div>
        </>
      ) : (
        <div className="no-data">
          <p>No historical data available yet. Keep your watch connected to collect data.</p>
        </div>
      )}
    </div>
  );
}

export default HistoricalData;

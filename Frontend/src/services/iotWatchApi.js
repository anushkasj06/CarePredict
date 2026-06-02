/**
 * IoT / Smartwatch API – talks to the unified Backend (port 4000).
 * All IOT endpoints live under /api/iot/* on the main server.
 * In dev the Vite proxy forwards /api → localhost:4000 so no absolute URL needed.
 */
import axios from 'axios';

const IOT_BASE = import.meta.env.VITE_IOT_WATCH_URL || '';
const IOT = `${IOT_BASE}/api/iot`;

/** Read the user token from localStorage (same key AppContext uses). */
const authHeaders = () => {
  const token = localStorage.getItem('utoken');
  return token ? { utoken: token } : {};
};

// Health data APIs
export const getHealthData = async () => {
  const { data } = await axios.get(`${IOT}/health`);
  return data;
};

export const getHealthSummary = async () => {
  const { data } = await axios.get(`${IOT}/health/summary`);
  return data;
};

export const getHealthMetric = async (metric) => {
  const { data } = await axios.get(`${IOT}/health/details/${metric}`);
  return data;
};

export const updateHealthData = async (payload) => {
  const { data } = await axios.post(`${IOT}/gadgetbridge/update`, payload);
  return data;
};

// Device APIs
export const scanDevices = async () => {
  const { data } = await axios.get(`${IOT}/devices/scan`);
  return data;
};

export const connectDevice = async (address, name) => {
  const { data } = await axios.post(`${IOT}/devices/connect`, { address, name }, { headers: authHeaders() });
  return data;
};

export const disconnectDevice = async () => {
  const { data } = await axios.post(`${IOT}/devices/disconnect`, {}, { headers: authHeaders() });
  return data;
};

// Historical & analytics (for charts)
export const getHistoricalData = async (metric, days) => {
  const { data } = await axios.get(`${IOT}/data/historical`, {
    params: { metric, days },
    headers: authHeaders(),
  });
  return data;
};

export const getAnalytics = async (metric, days) => {
  const { data } = await axios.get(`${IOT}/data/analytics`, {
    params: { metric, days },
    headers: authHeaders(),
  });
  return data;
};

// Re-export base for anything that still needs the raw URL
export const IOT_WATCH_BASE_URL = IOT_BASE || 'http://localhost:4000';

import io from 'socket.io-client';
import axios from 'axios';

export const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

let socket = null;

export const initializeSocket = () => {
  if (!socket) {
    socket = io(API_BASE_URL, {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5
    });

    socket.on('connect', () => {
      console.log('Connected to backend');
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from backend');
    });

    socket.on('deviceConnected', (device) => {
      console.log('Device connected:', device);
    });

    socket.on('deviceDisconnected', (info) => {
      console.log('Device disconnected:', info);
    });
  }
  return socket;
};

export const getSocket = () => {
  if (!socket) {
    initializeSocket();
  }
  return socket;
};

// API Calls
export const getHealthData = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/iot/health`);
    return response.data;
  } catch (error) {
    console.error('Error fetching health data:', error);
    throw error;
  }
};

export const getHealthSummary = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/iot/health/summary`);
    return response.data;
  } catch (error) {
    console.error('Error fetching health summary:', error);
    throw error;
  }
};

export const getHealthMetric = async (metric) => {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/iot/health/details/${metric}`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching ${metric} data:`, error);
    throw error;
  }
};

export const updateHealthData = async (data) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/api/iot/gadgetbridge/update`, data);
    return response.data;
  } catch (error) {
    console.error('Error updating health data:', error);
    throw error;
  }
};

export const getHeartPrediction = async (cholesterol) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/api/iot/predictions/heart`, { cholesterol });
    return response.data;
  } catch (error) {
    console.error('Error fetching heart prediction:', error);
    throw error;
  }
};

/**
 * iotRoutes.js  –  All IOT / Watch / Health-monitor endpoints
 * ==============================================================
 * Extracted from the standalone IOT backend and converted to ESM
 * so it can be mounted inside the main Backend server.
 *
 * Mounted at:  /api/iot  (prefix added in server.js)
 *
 * Exports: { iotRouter, setupIOT }
 *   - iotRouter : Express Router with all REST endpoints
 *   - setupIOT  : function(io) called once to wire Socket.IO + CSV poller
 */

import { Router } from 'express';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { parse as csvParseSync } from 'csv-parse/sync';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';

// Watch sensor models
import WatchHeartRate from '../models/watchHeartRateModel.js';
import WatchBloodPressure from '../models/watchBloodPressureModel.js';
import WatchStressLevel from '../models/watchStressLevelModel.js';
import WatchBatteryLevel from '../models/watchBatteryLevelModel.js';

// Auth – lightweight JWT-only check (no wallet binding needed for IOT)
const iotAuth = (req, res, next) => {
  try {
    const token = req.headers.utoken;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Not Authorized. Please login first.' });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id;
    req.body.userId = decoded.id;
    next();
  } catch (error) {
    console.error('[IOT Auth] Token verification failed:', error.message);
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
};

// ── Resolve paths relative to project root ──────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');           // Hackathon/
const WATCH_DATA_DIR = path.join(PROJECT_ROOT, 'IOT', 'watch', 'watch_data');
const WATCH_SCRIPTS_DIR = path.join(PROJECT_ROOT, 'IOT', 'watch');

// Determine Python executable
const venvPython = path.join(PROJECT_ROOT, 'IOT', '.venv', 'bin', 'python');
const PYTHON_EXEC = process.env.PYTHON_EXEC || (fs.existsSync(venvPython) ? venvPython : 'python3');

// ── In-memory state ─────────────────────────────────────────────────
let connectedDevice = null;
let loggerProcess = null;

// Active user session
let activeUserId = null;
let activeUserName = null;
let activeUserEmail = null;

// Global health data (backward compat for unauthenticated reads)
let healthData = {
  heartRate: 0,
  bloodPressure: { systolic: 0, diastolic: 0 },
  stressLevel: 0,
  battery: 0,
  timestamp: new Date().toISOString()
};

// ── Helpers ─────────────────────────────────────────────────────────
async function resolveUserInfo(userId) {
  try {
    const db = mongoose.connection.db;
    const user = await db.collection('users').findOne(
      { _id: new mongoose.Types.ObjectId(userId) },
      { projection: { name: 1, email: 1 } }
    );
    return user || null;
  } catch (err) {
    console.error('[resolveUserInfo] Error:', err.message);
    return null;
  }
}

function getHeartRateStatus(heartRate) {
  if (heartRate < 60) return 'Low';
  if (heartRate < 100) return 'Normal';
  if (heartRate < 120) return 'Elevated';
  return 'High';
}

function getBloodPressureStatus(bp) {
  const { systolic, diastolic } = bp;
  if (systolic < 120 && diastolic < 80) return 'Normal';
  if (systolic < 130 && diastolic < 80) return 'Elevated';
  if (systolic < 140 || diastolic < 90) return 'Stage 1 Hypertension';
  return 'Stage 2 Hypertension';
}

function getStressLevelStatus(stress) {
  if (stress < 25) return 'Relaxed';
  if (stress < 50) return 'Normal';
  if (stress < 75) return 'Stressed';
  return 'High Stress';
}

function calculateStatistics(values, unit) {
  if (values.length === 0) return { min: 0, max: 0, average: 0, latest: 0, unit };
  values.sort((a, b) => a - b);
  return {
    min: values[0],
    max: values[values.length - 1],
    average: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
    median: values[Math.floor(values.length / 2)],
    latest: values[values.length - 1],
    unit,
    count: values.length
  };
}

// ── Save health data to MongoDB ─────────────────────────────────────
async function saveHealthDataToMongo(userId, data) {
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toTimeString().split(' ')[0];
  const userOid = new mongoose.Types.ObjectId(userId);

  const saves = [];

  if (data.heartRate && Number(data.heartRate) > 0) {
    saves.push(
      WatchHeartRate.create({ userId: userOid, timestamp: now, date: dateStr, time: timeStr, bpm: Number(data.heartRate) })
        .then(doc => console.log(`  [MongoDB] [${activeUserName}] Heart Rate: ${doc.bpm} BPM saved`))
    );
  }

  if (data.bloodPressure && (Number(data.bloodPressure.systolic) > 0 || Number(data.bloodPressure.diastolic) > 0)) {
    saves.push(
      WatchBloodPressure.create({ userId: userOid, timestamp: now, date: dateStr, time: timeStr, systolic: Number(data.bloodPressure.systolic), diastolic: Number(data.bloodPressure.diastolic) })
        .then(doc => console.log(`  [MongoDB] [${activeUserName}] Blood Pressure: ${doc.systolic}/${doc.diastolic} mmHg saved`))
    );
  }

  if (data.stressLevel !== undefined && data.stressLevel !== null) {
    saves.push(
      WatchStressLevel.create({ userId: userOid, timestamp: now, date: dateStr, time: timeStr, stressLevel: Number(data.stressLevel) })
        .then(doc => console.log(`  [MongoDB] [${activeUserName}] Stress Level: ${doc.stressLevel} saved`))
    );
  }

  if (data.battery !== undefined && Number(data.battery) > 0) {
    saves.push(
      WatchBatteryLevel.create({ userId: userOid, timestamp: now, date: dateStr, time: timeStr, levelPercent: Number(data.battery) })
        .then(doc => console.log(`  [MongoDB] [${activeUserName}] Battery: ${doc.levelPercent}% saved`))
    );
  }

  if (saves.length > 0) await Promise.all(saves);
}

// ══════════════════════════════════════════════════════════════════════
// EXPRESS ROUTER
// ══════════════════════════════════════════════════════════════════════
const iotRouter = Router();

// ── Device Management ───────────────────────────────────────────────
iotRouter.get('/devices/scan', async (req, res) => {
  try {
    const pythonProcess = spawn(PYTHON_EXEC, [path.join(WATCH_SCRIPTS_DIR, 'scan_devices.py')]);
    let output = '';
    let error = '';

    pythonProcess.stdout.on('data', d => { output += d.toString(); });
    pythonProcess.stderr.on('data', d => { error += d.toString(); });

    pythonProcess.on('close', code => {
      if (code === 0) {
        const devices = [];
        const lines = output.split('\n');
        let inDeviceList = false;
        for (const line of lines) {
          if (line.includes('Found Devices')) { inDeviceList = true; continue; }
          if (inDeviceList && line.trim().startsWith('Name:')) {
            const match = line.match(/Name: ([^,]+), Address\/UUID: (.+)/);
            if (match) devices.push({ name: match[1].trim(), address: match[2].trim(), type: 'smartwatch' });
          }
        }
        res.json({ success: true, devices, message: `Found ${devices.length} devices` });
      } else {
        res.status(500).json({ success: false, error: 'Failed to scan devices', details: error });
      }
    });

    setTimeout(() => { if (pythonProcess.exitCode === null) pythonProcess.kill(); }, 15000);
  } catch (error) {
    console.error('Error scanning devices:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

iotRouter.post('/devices/connect', iotAuth, async (req, res) => {
  try {
    const { address, name, userId } = req.body;
    if (!address) return res.status(400).json({ success: false, error: 'Device address is required' });

    activeUserId = userId;
    const userInfo = await resolveUserInfo(userId);
    activeUserName = userInfo?.name || 'Unknown';
    activeUserEmail = userInfo?.email || 'Unknown';
    console.log(`\n${'='.repeat(60)}`);
    console.log(`[SESSION] User linked to watch session`);
    console.log(`  User ID   : ${activeUserId}`);
    console.log(`  Name      : ${activeUserName}`);
    console.log(`  Email     : ${activeUserEmail}`);
    console.log(`${'='.repeat(60)}\n`);

    connectedDevice = { address, name, connectedAt: new Date().toISOString(), userId };

    const loggerPath = path.join(WATCH_SCRIPTS_DIR, 'gobolt_logger.py');
    loggerProcess = spawn(PYTHON_EXEC, [loggerPath], { env: { ...process.env, WATCH_ADDRESS: address } });

    loggerProcess.stdout.on('data', d => console.log(`[Logger Output]: ${d}`));
    loggerProcess.stderr.on('data', d => console.error(`[Logger Error]: ${d}`));
    loggerProcess.on('close', code => {
      console.log(`Logger process exited with code ${code}`);
      loggerProcess = null; connectedDevice = null;
      // io reference set in setupIOT
      if (iotRouter._io) iotRouter._io.emit('deviceDisconnected', { address, reason: 'process ended' });
    });

    await new Promise(r => setTimeout(r, 2000));

    res.json({ success: true, message: 'Device connected and logger started', device: connectedDevice });
    if (iotRouter._io) iotRouter._io.emit('deviceConnected', connectedDevice);

  } catch (error) {
    console.error('Error connecting to device:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

iotRouter.get('/devices/connected', (req, res) => {
  res.json({ success: true, device: connectedDevice, isLogging: loggerProcess !== null });
});

iotRouter.post('/devices/disconnect', (req, res) => {
  try {
    if (loggerProcess) { loggerProcess.kill(); loggerProcess = null; }
    const device = connectedDevice; connectedDevice = null;
    console.log(`[SESSION] User ${activeUserName} (${activeUserId}) disconnected watch`);
    res.json({ success: true, message: 'Device disconnected', device });
    if (iotRouter._io) iotRouter._io.emit('deviceDisconnected', { address: device?.address });
  } catch (error) {
    console.error('Error disconnecting device:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── Session Link / Unlink ───────────────────────────────────────────
iotRouter.post('/session/link', iotAuth, async (req, res) => {
  try {
    const userId = req.userId;
    activeUserId = userId;
    const userInfo = await resolveUserInfo(userId);
    activeUserName = userInfo?.name || 'Unknown';
    activeUserEmail = userInfo?.email || 'Unknown';

    console.log(`\n${'='.repeat(60)}`);
    console.log(`[SESSION] User session linked`);
    console.log(`  User ID   : ${activeUserId}`);
    console.log(`  Name      : ${activeUserName}`);
    console.log(`  Email     : ${activeUserEmail}`);
    console.log(`${'='.repeat(60)}\n`);

    res.json({ success: true, message: `Session linked for ${activeUserName}`, user: { id: activeUserId, name: activeUserName, email: activeUserEmail } });
  } catch (error) {
    console.error('Error linking session:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

iotRouter.post('/session/unlink', (req, res) => {
  console.log(`[SESSION] Unlinking user ${activeUserName} (${activeUserId})`);
  activeUserId = null; activeUserName = null; activeUserEmail = null;
  res.json({ success: true, message: 'Session unlinked' });
});

iotRouter.get('/session/active', (req, res) => {
  res.json({
    success: true,
    activeUser: activeUserId ? { id: activeUserId, name: activeUserName, email: activeUserEmail } : null
  });
});

// ── Gadgetbridge push ───────────────────────────────────────────────
iotRouter.post('/gadgetbridge/update', async (req, res) => {
  try {
    const data = req.body;
    if (data.heartRate !== undefined) healthData.heartRate = data.heartRate;
    if (data.bloodPressure) {
      healthData.bloodPressure.systolic = data.bloodPressure.systolic || 0;
      healthData.bloodPressure.diastolic = data.bloodPressure.diastolic || 0;
    }
    if (data.stressLevel !== undefined) healthData.stressLevel = data.stressLevel;
    if (data.battery !== undefined) healthData.battery = data.battery;
    healthData.timestamp = new Date().toISOString();

    if (activeUserId) await saveHealthDataToMongo(activeUserId, healthData);
    if (iotRouter._io) iotRouter._io.emit('healthDataUpdate', healthData);

    res.status(200).json({ success: true, message: 'Health data updated successfully', data: healthData });
  } catch (error) {
    console.error('Error updating health data:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── Health data reads (backward compat, no auth) ────────────────────
iotRouter.get('/health', (req, res) => res.json(healthData));

iotRouter.get('/health/details/:metric', (req, res) => {
  const { metric } = req.params;
  if (healthData.hasOwnProperty(metric)) {
    res.json({ metric, value: healthData[metric], timestamp: healthData.timestamp });
  } else {
    res.status(404).json({ error: 'Metric not found' });
  }
});

iotRouter.get('/health/summary', (req, res) => {
  res.json({
    summary: {
      heartRate: { value: healthData.heartRate, unit: 'bpm', status: getHeartRateStatus(healthData.heartRate) },
      bloodPressure: { systolic: healthData.bloodPressure.systolic, diastolic: healthData.bloodPressure.diastolic, unit: 'mmHg', status: getBloodPressureStatus(healthData.bloodPressure) },
      stressLevel: { value: healthData.stressLevel, unit: 'level', status: getStressLevelStatus(healthData.stressLevel) },
      battery: { value: healthData.battery, unit: '%' }
    },
    timestamp: healthData.timestamp
  });
});

// ── Per-user health data from MongoDB (authenticated) ───────────────
iotRouter.get('/user/health', iotAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const [latestHr, latestBp, latestStress, latestBattery] = await Promise.all([
      WatchHeartRate.findOne({ userId }).sort({ timestamp: -1 }).lean(),
      WatchBloodPressure.findOne({ userId }).sort({ timestamp: -1 }).lean(),
      WatchStressLevel.findOne({ userId }).sort({ timestamp: -1 }).lean(),
      WatchBatteryLevel.findOne({ userId }).sort({ timestamp: -1 }).lean()
    ]);

    res.json({
      success: true, userId,
      data: {
        heartRate: latestHr?.bpm || 0,
        bloodPressure: { systolic: latestBp?.systolic || 0, diastolic: latestBp?.diastolic || 0 },
        stressLevel: latestStress?.stressLevel || 0,
        battery: latestBattery?.levelPercent || 0,
        timestamp: latestHr?.timestamp || latestBp?.timestamp || new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching user health:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

iotRouter.get('/user/health/historical', iotAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const { metric = 'heartRate', days = 7 } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));
    const filter = { userId: new mongoose.Types.ObjectId(userId), timestamp: { $gte: cutoffDate } };
    let data = [];

    switch (metric) {
      case 'heartRate':     data = await WatchHeartRate.find(filter).sort({ timestamp: -1 }).lean(); break;
      case 'bloodPressure': data = await WatchBloodPressure.find(filter).sort({ timestamp: -1 }).lean(); break;
      case 'stress':        data = await WatchStressLevel.find(filter).sort({ timestamp: -1 }).lean(); break;
      case 'battery':       data = await WatchBatteryLevel.find(filter).sort({ timestamp: -1 }).lean(); break;
      default: return res.status(400).json({ success: false, error: 'Invalid metric type' });
    }

    console.log(`[QUERY] User ${userId} requested ${metric} history (${days}d) → ${data.length} records`);
    res.json({ success: true, userId, metric, period: `${days} days`, count: data.length, data });
  } catch (error) {
    console.error('Error fetching historical data:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

iotRouter.get('/user/health/analytics', iotAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const { metric = 'heartRate', days = 7 } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));

    const matchStage = { $match: { userId: new mongoose.Types.ObjectId(userId), timestamp: { $gte: cutoffDate } } };
    let analytics = {};
    let dataPoints = 0;

    if (metric === 'heartRate') {
      const r = await WatchHeartRate.aggregate([matchStage, { $match: { bpm: { $gt: 0 } } }, { $group: { _id: null, min: { $min: '$bpm' }, max: { $max: '$bpm' }, avg: { $avg: '$bpm' }, count: { $sum: 1 }, latest: { $last: '$bpm' } } }]);
      if (r.length) { analytics = { min: r[0].min, max: r[0].max, average: Math.round(r[0].avg), latest: r[0].latest, unit: 'BPM', count: r[0].count }; dataPoints = r[0].count; }
    } else if (metric === 'bloodPressure') {
      const r = await WatchBloodPressure.aggregate([matchStage, { $match: { systolic: { $gt: 0 } } }, { $group: { _id: null, minSys: { $min: '$systolic' }, maxSys: { $max: '$systolic' }, avgSys: { $avg: '$systolic' }, minDia: { $min: '$diastolic' }, maxDia: { $max: '$diastolic' }, avgDia: { $avg: '$diastolic' }, count: { $sum: 1 }, latestSys: { $last: '$systolic' }, latestDia: { $last: '$diastolic' } } }]);
      if (r.length) { analytics = { systolic: { min: r[0].minSys, max: r[0].maxSys, average: Math.round(r[0].avgSys), latest: r[0].latestSys, unit: 'mmHg' }, diastolic: { min: r[0].minDia, max: r[0].maxDia, average: Math.round(r[0].avgDia), latest: r[0].latestDia, unit: 'mmHg' }, count: r[0].count }; dataPoints = r[0].count; }
    } else if (metric === 'stress') {
      const r = await WatchStressLevel.aggregate([matchStage, { $group: { _id: null, min: { $min: '$stressLevel' }, max: { $max: '$stressLevel' }, avg: { $avg: '$stressLevel' }, count: { $sum: 1 }, latest: { $last: '$stressLevel' } } }]);
      if (r.length) { analytics = { min: r[0].min, max: r[0].max, average: Math.round(r[0].avg), latest: r[0].latest, unit: 'level', count: r[0].count }; dataPoints = r[0].count; }
    } else if (metric === 'battery') {
      const r = await WatchBatteryLevel.aggregate([matchStage, { $group: { _id: null, min: { $min: '$levelPercent' }, max: { $max: '$levelPercent' }, avg: { $avg: '$levelPercent' }, count: { $sum: 1 }, latest: { $last: '$levelPercent' } } }]);
      if (r.length) { analytics = { min: r[0].min, max: r[0].max, average: Math.round(r[0].avg), latest: r[0].latest, unit: '%', count: r[0].count }; dataPoints = r[0].count; }
    } else {
      return res.status(400).json({ success: false, error: 'Invalid metric type' });
    }

    console.log(`[ANALYTICS] User ${userId} → ${metric} (${days}d): ${dataPoints} data points`);
    res.json({ success: true, userId, metric, period: `${days} days`, dataPoints, analytics });
  } catch (error) {
    console.error('Error calculating analytics:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

iotRouter.get('/user/health/summary', iotAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const [latestHr, latestBp, latestStress, latestBattery] = await Promise.all([
      WatchHeartRate.findOne({ userId }).sort({ timestamp: -1 }).lean(),
      WatchBloodPressure.findOne({ userId }).sort({ timestamp: -1 }).lean(),
      WatchStressLevel.findOne({ userId }).sort({ timestamp: -1 }).lean(),
      WatchBatteryLevel.findOne({ userId }).sort({ timestamp: -1 }).lean()
    ]);

    const hr = latestHr?.bpm || 0;
    const bp = { systolic: latestBp?.systolic || 0, diastolic: latestBp?.diastolic || 0 };
    const stress = latestStress?.stressLevel || 0;
    const battery = latestBattery?.levelPercent || 0;

    res.json({
      success: true, userId,
      summary: {
        heartRate: { value: hr, unit: 'bpm', status: getHeartRateStatus(hr) },
        bloodPressure: { systolic: bp.systolic, diastolic: bp.diastolic, unit: 'mmHg', status: getBloodPressureStatus(bp) },
        stressLevel: { value: stress, unit: 'level', status: getStressLevelStatus(stress) },
        battery: { value: battery, unit: '%' }
      },
      timestamp: latestHr?.timestamp || new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching user health summary:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

iotRouter.get('/user/health/counts', iotAuth, async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.userId);
    const [hrCount, bpCount, stressCount, batteryCount] = await Promise.all([
      WatchHeartRate.countDocuments({ userId }),
      WatchBloodPressure.countDocuments({ userId }),
      WatchStressLevel.countDocuments({ userId }),
      WatchBatteryLevel.countDocuments({ userId })
    ]);

    res.json({
      success: true, userId: req.userId,
      counts: { heartRate: hrCount, bloodPressure: bpCount, stress: stressCount, battery: batteryCount, total: hrCount + bpCount + stressCount + batteryCount }
    });
  } catch (error) {
    console.error('Error fetching counts:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── Legacy CSV-based historical / analytics ─────────────────────────
iotRouter.get('/data/historical', (req, res) => {
  try {
    const { metric = 'heartRate', days = 7 } = req.query;
    const fileMap = { heartRate: 'heart_rate.csv', bloodPressure: 'blood_pressure.csv', stress: 'stress.csv', battery: 'battery.csv' };
    const filename = fileMap[metric];
    if (!filename) return res.status(400).json({ success: false, error: 'Invalid metric type' });

    const filepath = path.join(WATCH_DATA_DIR, filename);
    if (!fs.existsSync(filepath)) return res.json({ success: true, metric, data: [], message: 'No historical data available yet' });

    let fileContent = fs.readFileSync(filepath, 'utf-8');
    if (metric === 'heartRate' && !fileContent.startsWith('Timestamp')) fileContent = 'Timestamp,Date,Time,BPM\n' + fileContent.trim();

    const records = csvParseSync(fileContent, { columns: true, skip_empty_lines: true });
    const cutoffDate = new Date(); cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));
    const filteredData = records.filter(r => new Date(r.Timestamp) >= cutoffDate);

    res.json({ success: true, metric, period: `${days} days`, count: filteredData.length, data: filteredData });
  } catch (error) {
    console.error('Error retrieving historical data:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

iotRouter.get('/data/analytics', (req, res) => {
  try {
    const { metric = 'heartRate', days = 7 } = req.query;
    const fileMap = { heartRate: 'heart_rate.csv', bloodPressure: 'blood_pressure.csv', stress: 'stress.csv', battery: 'battery.csv' };
    const filename = fileMap[metric];
    if (!filename) return res.status(400).json({ success: false, error: 'Invalid metric type' });

    const filepath = path.join(WATCH_DATA_DIR, filename);
    if (!fs.existsSync(filepath)) return res.json({ success: true, metric, analytics: null, message: 'No data available for analytics' });

    let fileContent = fs.readFileSync(filepath, 'utf-8');
    if (metric === 'heartRate' && !fileContent.startsWith('Timestamp')) fileContent = 'Timestamp,Date,Time,BPM\n' + fileContent.trim();

    const records = csvParseSync(fileContent, { columns: true, skip_empty_lines: true });
    const cutoffDate = new Date(); cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));
    const filteredData = records.filter(r => new Date(r.Timestamp) >= cutoffDate);

    let analytics = {};
    if (metric === 'heartRate') {
      analytics = calculateStatistics(filteredData.map(r => parseInt(r.BPM)).filter(v => v > 0), 'BPM');
    } else if (metric === 'bloodPressure') {
      analytics = { systolic: calculateStatistics(filteredData.map(r => parseInt(r.Systolic)).filter(v => v > 0), 'mmHg'), diastolic: calculateStatistics(filteredData.map(r => parseInt(r.Diastolic)).filter(v => v > 0), 'mmHg') };
    } else if (metric === 'stress') {
      analytics = calculateStatistics(filteredData.map(r => parseInt(r.StressLevel)).filter(v => v >= 0), 'level');
    } else {
      analytics = { rawData: filteredData.slice(0, 10) };
    }

    res.json({ success: true, metric, period: `${days} days`, dataPoints: filteredData.length, analytics });
  } catch (error) {
    console.error('Error calculating analytics:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── Watch trigger ───────────────────────────────────────────────────
iotRouter.post('/watch/trigger', (req, res) => {
  try {
    const { metric } = req.body || {};
    const allowed = ['heartRate', 'bloodPressure', 'stress'];
    if (!metric || !allowed.includes(metric)) return res.status(400).json({ success: false, error: 'Invalid or missing metric' });
    if (!connectedDevice || !loggerProcess) return res.status(400).json({ success: false, error: 'Watch is not connected or logger not running' });

    const triggerPath = path.join(WATCH_DATA_DIR, 'trigger_command.json');
    fs.writeFileSync(triggerPath, JSON.stringify({ metric, requestedAt: new Date().toISOString() }), 'utf8');
    return res.json({ success: true, message: `Trigger sent for ${metric}`, commandFile: triggerPath });
  } catch (error) {
    console.error('Error writing trigger command:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── Heart Risk Prediction ───────────────────────────────────────────
iotRouter.post('/predictions/heart', async (req, res) => {
  try {
    const { cholesterol } = req.body || {};
    if (cholesterol === undefined || cholesterol === null || Number.isNaN(Number(cholesterol))) {
      return res.status(400).json({ success: false, error: 'cholesterol is required and must be a number' });
    }

    const predictionScript = path.join(WATCH_SCRIPTS_DIR, 'prediction.py');
    const bpPath = path.join(WATCH_DATA_DIR, 'blood_pressure.csv');
    const hrPath = path.join(WATCH_DATA_DIR, 'heart_rate.csv');

    if (!fs.existsSync(predictionScript)) return res.status(500).json({ success: false, error: 'prediction.py script not found' });
    if (!fs.existsSync(bpPath) || !fs.existsSync(hrPath)) return res.status(500).json({ success: false, error: 'Required CSV data files not found' });

    const pythonProcess = spawn(PYTHON_EXEC, [predictionScript, '--bp', bpPath, '--hr', hrPath, '--chol', String(cholesterol)]);
    let stdout = '', stderr = '';
    pythonProcess.stdout.on('data', d => { stdout += d.toString(); });
    pythonProcess.stderr.on('data', d => { stderr += d.toString(); });

    const timeout = setTimeout(() => { if (pythonProcess.exitCode === null) pythonProcess.kill('SIGKILL'); }, 30000);

    pythonProcess.on('close', code => {
      clearTimeout(timeout);
      if (code !== 0) return res.status(500).json({ success: false, error: 'Prediction process failed', details: stderr || stdout });
      try {
        const trimmed = stdout.trim();
        const jsonStart = trimmed.indexOf('{');
        return res.json(JSON.parse(jsonStart >= 0 ? trimmed.slice(jsonStart) : trimmed));
      } catch (parseErr) {
        return res.status(500).json({ success: false, error: 'Failed to parse prediction output', details: stdout || stderr });
      }
    });
  } catch (error) {
    console.error('Error running heart prediction:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── Data list ───────────────────────────────────────────────────────
iotRouter.get('/data/list', (req, res) => {
  try {
    if (!fs.existsSync(WATCH_DATA_DIR)) return res.json({ success: true, availableMetrics: [], message: 'Watch data directory not found' });
    const files = fs.readdirSync(WATCH_DATA_DIR).filter(f => f.endsWith('.csv'));
    const metrics = files.map(filename => {
      const filepath = path.join(WATCH_DATA_DIR, filename);
      const stats = fs.statSync(filepath);
      const content = fs.readFileSync(filepath, 'utf-8');
      const lines = content.split('\n').filter(l => l.trim()).length - 1;
      return { name: filename.replace('.csv', ''), filename, entries: lines, lastModified: stats.mtime.toISOString(), size: stats.size };
    });
    res.json({ success: true, availableMetrics: metrics, dataDirectory: WATCH_DATA_DIR });
  } catch (error) {
    console.error('Error listing data files:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ══════════════════════════════════════════════════════════════════════
// setupIOT(io)  –  Wire up Socket.IO + CSV Poller
// ══════════════════════════════════════════════════════════════════════
const csvLineTracker = { heart_rate: 0, blood_pressure: 0, stress: 0, battery: 0 };

function readLastNonZeroValue(filepath, columnName, maxLookback = 200) {
  try {
    if (!fs.existsSync(filepath)) return null;
    const content = fs.readFileSync(filepath, 'utf8').trim();
    if (!content) return null;
    const lines = content.split('\n').filter(Boolean);
    if (lines.length < 2) return null;
    const header = lines[0].split(',').map(h => h.trim());

    for (let i = lines.length - 1, looked = 0; i >= 1 && looked < maxLookback; i--, looked++) {
      const cols = lines[i].split(',').map(c => c.trim());
      const idx = header.indexOf(columnName);
      let val = idx !== -1 && idx < cols.length ? cols[idx] : cols[cols.length - 1];
      const num = Number(val);
      if (Number.isFinite(num) && num > 0) return num;
    }
    return null;
  } catch { return null; }
}

function getNewCsvRows(filepath, trackerKey) {
  try {
    if (!fs.existsSync(filepath)) return [];
    const content = fs.readFileSync(filepath, 'utf8').trim();
    if (!content) return [];
    const lines = content.split('\n').filter(Boolean);
    if (lines.length < 2) return [];

    let header = lines[0].split(',').map(h => h.trim());

    if (trackerKey === 'heart_rate' && !lines[0].includes('Timestamp')) {
      header = ['Timestamp', 'Date', 'Time', 'BPM'];
      const lastProcessed = csvLineTracker[trackerKey] || 0;
      const newLines = lines.slice(lastProcessed);
      csvLineTracker[trackerKey] = lines.length;
      return newLines.map(line => { const cols = line.split(',').map(c => c.trim()); const obj = {}; header.forEach((h, i) => { obj[h] = cols[i] || ''; }); return obj; });
    }

    const lastProcessed = csvLineTracker[trackerKey] || 0;
    const startIdx = lastProcessed + 1;
    if (startIdx >= lines.length) return [];
    const newLines = lines.slice(startIdx);
    csvLineTracker[trackerKey] = lines.length - 1;
    return newLines.map(line => { const cols = line.split(',').map(c => c.trim()); const obj = {}; header.forEach((h, i) => { obj[h] = cols[i] || ''; }); return obj; });
  } catch { return []; }
}

export function setupIOT(io) {
  // Give the router a reference to the Socket.IO server
  iotRouter._io = io;

  // Socket.IO handlers
  io.on('connection', (socket) => {
    console.log('[IOT] Client connected:', socket.id);
    socket.emit('healthDataUpdate', healthData);

    socket.on('authenticate', async (token) => {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.userId = decoded.id;
        activeUserId = decoded.id;
        const userInfo = await resolveUserInfo(decoded.id);
        activeUserName = userInfo?.name || 'Unknown';
        activeUserEmail = userInfo?.email || 'Unknown';
        console.log(`[Socket] Authenticated user: ${activeUserName} (${activeUserId})`);
        socket.emit('authenticated', { userId: activeUserId, name: activeUserName });
      } catch (err) {
        console.error('[Socket] Auth failed:', err.message);
        socket.emit('authError', { message: 'Invalid token' });
      }
    });

    socket.on('disconnect', () => console.log('[IOT] Client disconnected:', socket.id));
    socket.on('requestData', () => socket.emit('healthDataUpdate', healthData));
  });

  // CSV Poller (every 2 seconds)
  async function pollCsvFilesAndUpdate() {
    try {
      const hr = readLastNonZeroValue(path.join(WATCH_DATA_DIR, 'heart_rate.csv'), 'BPM');
      if (hr !== null && Number(hr) > 0) healthData.heartRate = Number(hr);

      const bpS = readLastNonZeroValue(path.join(WATCH_DATA_DIR, 'blood_pressure.csv'), 'Systolic');
      const bpD = readLastNonZeroValue(path.join(WATCH_DATA_DIR, 'blood_pressure.csv'), 'Diastolic');
      if (bpS !== null && Number(bpS) > 0) healthData.bloodPressure.systolic = Number(bpS);
      if (bpD !== null && Number(bpD) > 0) healthData.bloodPressure.diastolic = Number(bpD);

      const stress = readLastNonZeroValue(path.join(WATCH_DATA_DIR, 'stress.csv'), 'StressLevel');
      if (stress !== null && !isNaN(Number(stress))) healthData.stressLevel = Number(stress);

      const battery = readLastNonZeroValue(path.join(WATCH_DATA_DIR, 'battery.csv'), 'Level_Percent');
      if (battery !== null && !isNaN(Number(battery))) healthData.battery = Number(battery);

      healthData.timestamp = new Date().toISOString();
      io.emit('healthDataUpdate', healthData);

      // Save NEW CSV rows to MongoDB if a user is linked
      if (activeUserId) {
        const userOid = new mongoose.Types.ObjectId(activeUserId);

        for (const row of getNewCsvRows(path.join(WATCH_DATA_DIR, 'heart_rate.csv'), 'heart_rate')) {
          const bpm = parseInt(row.BPM);
          if (bpm > 0) { await WatchHeartRate.create({ userId: userOid, timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(), date: row.Date || '', time: row.Time || '', bpm }); console.log(`  [MongoDB] [${activeUserName}] Heart Rate: ${bpm} BPM → saved`); }
        }

        for (const row of getNewCsvRows(path.join(WATCH_DATA_DIR, 'blood_pressure.csv'), 'blood_pressure')) {
          const sys = parseInt(row.Systolic); const dia = parseInt(row.Diastolic);
          if (sys > 0 || dia > 0) { await WatchBloodPressure.create({ userId: userOid, timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(), date: row.Date || '', time: row.Time || '', systolic: sys, diastolic: dia }); console.log(`  [MongoDB] [${activeUserName}] Blood Pressure: ${sys}/${dia} mmHg → saved`); }
        }

        for (const row of getNewCsvRows(path.join(WATCH_DATA_DIR, 'stress.csv'), 'stress')) {
          const level = parseInt(row.StressLevel);
          if (!isNaN(level)) { await WatchStressLevel.create({ userId: userOid, timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(), date: row.Date || '', time: row.Time || '', stressLevel: level }); console.log(`  [MongoDB] [${activeUserName}] Stress: ${level} → saved`); }
        }

        for (const row of getNewCsvRows(path.join(WATCH_DATA_DIR, 'battery.csv'), 'battery')) {
          const lvl = parseInt(row.Level_Percent || row[' Level_Percent']);
          if (lvl > 0) { await WatchBatteryLevel.create({ userId: userOid, timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(), date: (row.Date || row[' Date'] || '').trim(), time: (row.Time || row[' Time'] || '').trim(), levelPercent: lvl }); console.log(`  [MongoDB] [${activeUserName}] Battery: ${lvl}% → saved`); }
        }

      }

      console.log('[CSV POLLER] Emitted healthDataUpdate:', {
        heartRate: healthData.heartRate,
        systolic: healthData.bloodPressure.systolic,
        diastolic: healthData.bloodPressure.diastolic,
        stressLevel: healthData.stressLevel,
        battery: healthData.battery,
        user: activeUserName || 'No user linked',
        timestamp: healthData.timestamp
      });
    } catch (err) {
      console.error('Error polling CSV files:', err);
    }
  }

  setInterval(pollCsvFilesAndUpdate, 2000);
  console.log('[IOT] CSV poller started (every 2s)');
}

export { iotRouter };

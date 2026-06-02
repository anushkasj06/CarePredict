const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parse/sync');
require('dotenv').config();

// MongoDB
const connectDB = require('./config/mongodb');
const WatchHeartRate = require('./models/heartRateModel');
const WatchBloodPressure = require('./models/bloodPressureModel');
const WatchStressLevel = require('./models/stressLevelModel');
const WatchBatteryLevel = require('./models/batteryLevelModel');
const WatchSteps = require('./models/stepsModel');

// Auth middleware
const authUser = require('./middleware/authUser');

// Mongoose for looking up user names (for logging)
const mongoose = require('mongoose');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost:5173"],
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Middleware
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5001;
const WATCH_DATA_DIR = path.join(__dirname, '../watch/watch_data');
const WATCH_SCRIPTS_DIR = path.join(__dirname, '../watch');

// Determine Python executable
const venvPython = path.join(__dirname, '..', '.venv', 'bin', 'python');
const PYTHON_EXEC = process.env.PYTHON_EXEC || (fs.existsSync(venvPython) ? venvPython : 'python3');

// Store latest health data (in-memory cache per user)
// Key: userId (string), Value: health data object
const userHealthDataCache = {};

// Global health data for backward compatibility (unauthenticated reads)
let healthData = {
  heartRate: 0,
  bloodPressure: { systolic: 0, diastolic: 0 },
  stressLevel: 0,
  battery: 0,
  timestamp: new Date().toISOString()
};

// Device Management State
let connectedDevice = null;
let loggerProcess = null;

// ==========================================
// ACTIVE USER SESSION TRACKING
// ==========================================
// Maps a socket/session to a userId so the poller knows
// which user to store CSV data for.
let activeUserId = null;   // the userId whose watch is currently connected
let activeUserName = null; // cached for logging
let activeUserEmail = null;

// Helper: get or initialise per-user cache entry
function getUserHealthData(userId) {
  if (!userHealthDataCache[userId]) {
    userHealthDataCache[userId] = {
      heartRate: 0,
      bloodPressure: { systolic: 0, diastolic: 0 },
      stressLevel: 0,
      battery: 0,
      timestamp: new Date().toISOString()
    };
  }
  return userHealthDataCache[userId];
}

// Helper: look up user name from DB for logging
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

// ==========================================
// CONNECT TO MONGODB THEN START SERVER
// ==========================================
(async () => {
  await connectDB();

  // ==================================================
  // DEVICE MANAGEMENT ROUTES
  // ==================================================

  app.get('/api/devices/scan', async (req, res) => {
    try {
      const pythonProcess = spawn(PYTHON_EXEC, [path.join(WATCH_SCRIPTS_DIR, 'scan_devices.py')]);

      let output = '';
      let error = '';

      pythonProcess.stdout.on('data', (data) => { output += data.toString(); });
      pythonProcess.stderr.on('data', (data) => { error += data.toString(); });

      pythonProcess.on('close', (code) => {
        if (code === 0) {
          const devices = [];
          const lines = output.split('\n');
          let inDeviceList = false;

          for (const line of lines) {
            if (line.includes('Found Devices')) { inDeviceList = true; continue; }
            if (inDeviceList && line.trim().startsWith('Name:')) {
              const match = line.match(/Name: ([^,]+), Address\/UUID: (.+)/);
              if (match) {
                devices.push({ name: match[1].trim(), address: match[2].trim(), type: 'smartwatch' });
              }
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

  /**
   * POST /api/devices/connect
   * Connects to a Bluetooth device and starts the logger.
   * Requires auth so we know which user to tag the data with.
   */
  app.post('/api/devices/connect', authUser, async (req, res) => {
    try {
      const { address, name, userId } = req.body;

      if (!address) {
        return res.status(400).json({ success: false, error: 'Device address is required' });
      }

      // Set the active user for the CSV poller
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
      loggerProcess = spawn(PYTHON_EXEC, [loggerPath], {
        env: { ...process.env, WATCH_ADDRESS: address }
      });

      let initialized = false;

      loggerProcess.stdout.on('data', (data) => {
        console.log(`[Logger Output]: ${data}`);
        if (!initialized && data.toString().includes('Connected')) { initialized = true; }
      });

      loggerProcess.stderr.on('data', (data) => {
        console.error(`[Logger Error]: ${data}`);
      });

      loggerProcess.on('close', (code) => {
        console.log(`Logger process exited with code ${code}`);
        loggerProcess = null;
        connectedDevice = null;
        io.emit('deviceDisconnected', { address, reason: 'process ended' });
      });

      await new Promise(resolve => setTimeout(resolve, 2000));

      res.json({ success: true, message: 'Device connected and logger started', device: connectedDevice });
      io.emit('deviceConnected', connectedDevice);

    } catch (error) {
      console.error('Error connecting to device:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/devices/connected', (req, res) => {
    res.json({ success: true, device: connectedDevice, isLogging: loggerProcess !== null });
  });

  app.post('/api/devices/disconnect', (req, res) => {
    try {
      if (loggerProcess) { loggerProcess.kill(); loggerProcess = null; }

      const device = connectedDevice;
      connectedDevice = null;

      console.log(`[SESSION] User ${activeUserName} (${activeUserId}) disconnected watch`);

      res.json({ success: true, message: 'Device disconnected', device });
      io.emit('deviceDisconnected', { address: device?.address });
    } catch (error) {
      console.error('Error disconnecting device:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ==================================================
  // USER SESSION – Link / Unlink user to IOT dashboard
  // ==================================================

  /**
   * POST /api/session/link
   * Called by the frontend after login to tell the IOT backend
   * which user is currently using the watch dashboard.
   */
  app.post('/api/session/link', authUser, async (req, res) => {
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

      res.json({
        success: true,
        message: `Session linked for ${activeUserName}`,
        user: { id: activeUserId, name: activeUserName, email: activeUserEmail }
      });
    } catch (error) {
      console.error('Error linking session:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  /**
   * POST /api/session/unlink
   * Clears the active user session.
   */
  app.post('/api/session/unlink', (req, res) => {
    console.log(`[SESSION] Unlinking user ${activeUserName} (${activeUserId})`);
    activeUserId = null;
    activeUserName = null;
    activeUserEmail = null;
    res.json({ success: true, message: 'Session unlinked' });
  });

  /**
   * GET /api/session/active
   * Returns the currently active user session info.
   */
  app.get('/api/session/active', (req, res) => {
    res.json({
      success: true,
      activeUser: activeUserId ? {
        id: activeUserId,
        name: activeUserName,
        email: activeUserEmail
      } : null
    });
  });

  // ==================================================
  // GADGETBRIDGE / HEALTH DATA PUSH ROUTES
  // ==================================================

  /**
   * POST /api/gadgetbridge/update
   * Receives health data from Gadgetbridge.
   * If a user is linked, data is ALSO saved to MongoDB.
   */
  app.post('/api/gadgetbridge/update', async (req, res) => {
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

      // Save to MongoDB if a user is linked
      if (activeUserId) {
        await saveHealthDataToMongo(activeUserId, healthData);
      }

      io.emit('healthDataUpdate', healthData);

      res.status(200).json({ success: true, message: 'Health data updated successfully', data: healthData });
    } catch (error) {
      console.error('Error updating health data:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ==================================================
  // HEALTH DATA READ ROUTES (backward compatible)
  // ==================================================

  app.get('/api/health', (req, res) => {
    res.json(healthData);
  });

  app.get('/api/health/details/:metric', (req, res) => {
    const { metric } = req.params;
    if (healthData.hasOwnProperty(metric)) {
      res.json({ metric, value: healthData[metric], timestamp: healthData.timestamp });
    } else {
      res.status(404).json({ error: 'Metric not found' });
    }
  });

  app.get('/api/health/summary', (req, res) => {
    res.json({
      summary: {
        heartRate: { value: healthData.heartRate, unit: 'bpm', status: getHeartRateStatus(healthData.heartRate) },
        bloodPressure: {
          systolic: healthData.bloodPressure.systolic,
          diastolic: healthData.bloodPressure.diastolic,
          unit: 'mmHg',
          status: getBloodPressureStatus(healthData.bloodPressure)
        },
        stressLevel: { value: healthData.stressLevel, unit: 'level', status: getStressLevelStatus(healthData.stressLevel) },
        battery: { value: healthData.battery, unit: '%' }
      },
      timestamp: healthData.timestamp
    });
  });

  // ==================================================
  // PER-USER HEALTH DATA FROM MONGODB (authenticated)
  // ==================================================

  /**
   * GET /api/user/health
   * Returns the latest health data for the authenticated user from MongoDB.
   */
  app.get('/api/user/health', authUser, async (req, res) => {
    try {
      const userId = req.userId;

      const [latestHr, latestBp, latestStress, latestBattery] = await Promise.all([
        WatchHeartRate.findOne({ userId }).sort({ timestamp: -1 }).lean(),
        WatchBloodPressure.findOne({ userId }).sort({ timestamp: -1 }).lean(),
        WatchStressLevel.findOne({ userId }).sort({ timestamp: -1 }).lean(),
        WatchBatteryLevel.findOne({ userId }).sort({ timestamp: -1 }).lean()
      ]);

      res.json({
        success: true,
        userId,
        data: {
          heartRate: latestHr?.bpm || 0,
          bloodPressure: {
            systolic: latestBp?.systolic || 0,
            diastolic: latestBp?.diastolic || 0
          },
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

  /**
   * GET /api/user/health/historical
   * Returns historical data for the authenticated user from MongoDB.
   * Query: metric=heartRate|bloodPressure|stress|battery|steps, days=7
   */
  app.get('/api/user/health/historical', authUser, async (req, res) => {
    try {
      const userId = req.userId;
      const { metric = 'heartRate', days = 7 } = req.query;

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));

      const filter = { userId: new mongoose.Types.ObjectId(userId), timestamp: { $gte: cutoffDate } };
      let data = [];

      switch (metric) {
        case 'heartRate':
          data = await WatchHeartRate.find(filter).sort({ timestamp: -1 }).lean();
          break;
        case 'bloodPressure':
          data = await WatchBloodPressure.find(filter).sort({ timestamp: -1 }).lean();
          break;
        case 'stress':
          data = await WatchStressLevel.find(filter).sort({ timestamp: -1 }).lean();
          break;
        case 'battery':
          data = await WatchBatteryLevel.find(filter).sort({ timestamp: -1 }).lean();
          break;
        case 'steps':
          data = await WatchSteps.find(filter).sort({ timestamp: -1 }).lean();
          break;
        default:
          return res.status(400).json({ success: false, error: 'Invalid metric type' });
      }

      console.log(`[QUERY] User ${userId} requested ${metric} history (${days}d) → ${data.length} records`);

      res.json({
        success: true,
        userId,
        metric,
        period: `${days} days`,
        count: data.length,
        data
      });
    } catch (error) {
      console.error('Error fetching historical data:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  /**
   * GET /api/user/health/analytics
   * Returns analytics for the authenticated user from MongoDB.
   * Query: metric=heartRate|bloodPressure|stress|battery, days=7
   */
  app.get('/api/user/health/analytics', authUser, async (req, res) => {
    try {
      const userId = req.userId;
      const { metric = 'heartRate', days = 7 } = req.query;

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));

      const matchStage = {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          timestamp: { $gte: cutoffDate }
        }
      };

      let analytics = {};
      let dataPoints = 0;

      if (metric === 'heartRate') {
        const result = await WatchHeartRate.aggregate([
          matchStage,
          { $match: { bpm: { $gt: 0 } } },
          {
            $group: {
              _id: null,
              min: { $min: '$bpm' },
              max: { $max: '$bpm' },
              avg: { $avg: '$bpm' },
              count: { $sum: 1 },
              latest: { $last: '$bpm' }
            }
          }
        ]);
        if (result.length > 0) {
          analytics = {
            min: result[0].min, max: result[0].max,
            average: Math.round(result[0].avg), latest: result[0].latest,
            unit: 'BPM', count: result[0].count
          };
          dataPoints = result[0].count;
        }
      } else if (metric === 'bloodPressure') {
        const result = await WatchBloodPressure.aggregate([
          matchStage,
          { $match: { systolic: { $gt: 0 } } },
          {
            $group: {
              _id: null,
              minSys: { $min: '$systolic' }, maxSys: { $max: '$systolic' }, avgSys: { $avg: '$systolic' },
              minDia: { $min: '$diastolic' }, maxDia: { $max: '$diastolic' }, avgDia: { $avg: '$diastolic' },
              count: { $sum: 1 },
              latestSys: { $last: '$systolic' }, latestDia: { $last: '$diastolic' }
            }
          }
        ]);
        if (result.length > 0) {
          analytics = {
            systolic: { min: result[0].minSys, max: result[0].maxSys, average: Math.round(result[0].avgSys), latest: result[0].latestSys, unit: 'mmHg' },
            diastolic: { min: result[0].minDia, max: result[0].maxDia, average: Math.round(result[0].avgDia), latest: result[0].latestDia, unit: 'mmHg' },
            count: result[0].count
          };
          dataPoints = result[0].count;
        }
      } else if (metric === 'stress') {
        const result = await WatchStressLevel.aggregate([
          matchStage,
          {
            $group: {
              _id: null,
              min: { $min: '$stressLevel' }, max: { $max: '$stressLevel' },
              avg: { $avg: '$stressLevel' }, count: { $sum: 1 },
              latest: { $last: '$stressLevel' }
            }
          }
        ]);
        if (result.length > 0) {
          analytics = {
            min: result[0].min, max: result[0].max,
            average: Math.round(result[0].avg), latest: result[0].latest,
            unit: 'level', count: result[0].count
          };
          dataPoints = result[0].count;
        }
      } else if (metric === 'battery') {
        const result = await WatchBatteryLevel.aggregate([
          matchStage,
          {
            $group: {
              _id: null,
              min: { $min: '$levelPercent' }, max: { $max: '$levelPercent' },
              avg: { $avg: '$levelPercent' }, count: { $sum: 1 },
              latest: { $last: '$levelPercent' }
            }
          }
        ]);
        if (result.length > 0) {
          analytics = {
            min: result[0].min, max: result[0].max,
            average: Math.round(result[0].avg), latest: result[0].latest,
            unit: '%', count: result[0].count
          };
          dataPoints = result[0].count;
        }
      } else {
        return res.status(400).json({ success: false, error: 'Invalid metric type' });
      }

      console.log(`[ANALYTICS] User ${userId} → ${metric} (${days}d): ${dataPoints} data points`);

      res.json({
        success: true,
        userId,
        metric,
        period: `${days} days`,
        dataPoints,
        analytics
      });
    } catch (error) {
      console.error('Error calculating analytics:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  /**
   * GET /api/user/health/summary
   * Full health summary for authenticated user pulled from MongoDB.
   */
  app.get('/api/user/health/summary', authUser, async (req, res) => {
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
        success: true,
        userId,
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

  /**
   * GET /api/user/health/counts
   * Returns the total count of stored records per metric for the authenticated user.
   */
  app.get('/api/user/health/counts', authUser, async (req, res) => {
    try {
      const userId = new mongoose.Types.ObjectId(req.userId);

      const [hrCount, bpCount, stressCount, batteryCount, stepsCount] = await Promise.all([
        WatchHeartRate.countDocuments({ userId }),
        WatchBloodPressure.countDocuments({ userId }),
        WatchStressLevel.countDocuments({ userId }),
        WatchBatteryLevel.countDocuments({ userId }),
        WatchSteps.countDocuments({ userId })
      ]);

      res.json({
        success: true,
        userId: req.userId,
        counts: {
          heartRate: hrCount,
          bloodPressure: bpCount,
          stress: stressCount,
          battery: batteryCount,
          steps: stepsCount,
          total: hrCount + bpCount + stressCount + batteryCount + stepsCount
        }
      });
    } catch (error) {
      console.error('Error fetching counts:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ==================================================
  // LEGACY CSV-BASED HISTORICAL / ANALYTICS (kept for backward compat)
  // ==================================================

  app.get('/api/data/historical', (req, res) => {
    try {
      const { metric = 'heartRate', days = 7 } = req.query;
      const fileMap = {
        heartRate: 'heart_rate.csv',
        bloodPressure: 'blood_pressure.csv',
        stress: 'stress.csv',
        battery: 'battery.csv'
      };

      const filename = fileMap[metric];
      if (!filename) return res.status(400).json({ success: false, error: 'Invalid metric type' });

      const filepath = path.join(WATCH_DATA_DIR, filename);
      if (!fs.existsSync(filepath)) {
        return res.json({ success: true, metric, data: [], message: 'No historical data available yet' });
      }

      let fileContent = fs.readFileSync(filepath, 'utf-8');
      if (metric === 'heartRate' && !fileContent.startsWith('Timestamp')) {
        fileContent = 'Timestamp,Date,Time,BPM\n' + fileContent.trim();
      }

      const records = csv.parse(fileContent, { columns: true, skip_empty_lines: true });
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));

      const filteredData = records.filter(r => new Date(r.Timestamp) >= cutoffDate);

      res.json({ success: true, metric, period: `${days} days`, count: filteredData.length, data: filteredData });
    } catch (error) {
      console.error('Error retrieving historical data:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/data/analytics', (req, res) => {
    try {
      const { metric = 'heartRate', days = 7 } = req.query;
      const fileMap = {
        heartRate: 'heart_rate.csv',
        bloodPressure: 'blood_pressure.csv',
        stress: 'stress.csv',
        battery: 'battery.csv'
      };

      const filename = fileMap[metric];
      if (!filename) return res.status(400).json({ success: false, error: 'Invalid metric type' });

      const filepath = path.join(WATCH_DATA_DIR, filename);
      if (!fs.existsSync(filepath)) {
        return res.json({ success: true, metric, analytics: null, message: 'No data available for analytics' });
      }

      let fileContent = fs.readFileSync(filepath, 'utf-8');
      if (metric === 'heartRate' && !fileContent.startsWith('Timestamp')) {
        fileContent = 'Timestamp,Date,Time,BPM\n' + fileContent.trim();
      }

      const records = csv.parse(fileContent, { columns: true, skip_empty_lines: true });
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));
      const filteredData = records.filter(r => new Date(r.Timestamp) >= cutoffDate);

      let analytics = {};
      if (metric === 'heartRate') {
        const values = filteredData.map(r => parseInt(r.BPM)).filter(v => v > 0);
        analytics = calculateStatistics(values, 'BPM');
      } else if (metric === 'bloodPressure') {
        const sysValues = filteredData.map(r => parseInt(r.Systolic)).filter(v => v > 0);
        const diaValues = filteredData.map(r => parseInt(r.Diastolic)).filter(v => v > 0);
        analytics = { systolic: calculateStatistics(sysValues, 'mmHg'), diastolic: calculateStatistics(diaValues, 'mmHg') };
      } else if (metric === 'stress') {
        const values = filteredData.map(r => parseInt(r.StressLevel)).filter(v => v >= 0);
        analytics = calculateStatistics(values, 'level');
      } else {
        const values = filteredData.map(r => Object.values(r).slice(3).map(v => parseInt(v)).filter(v => !isNaN(v)));
        analytics = { rawData: filteredData.slice(0, 10) };
      }

      res.json({ success: true, metric, period: `${days} days`, dataPoints: filteredData.length, analytics });
    } catch (error) {
      console.error('Error calculating analytics:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ==================================================
  // WATCH TRIGGER ROUTE
  // ==================================================

  app.post('/api/watch/trigger', (req, res) => {
    try {
      const { metric } = req.body || {};
      const allowed = ['heartRate', 'bloodPressure', 'stress'];

      if (!metric || !allowed.includes(metric)) {
        return res.status(400).json({ success: false, error: 'Invalid or missing metric' });
      }
      if (!connectedDevice || !loggerProcess) {
        return res.status(400).json({ success: false, error: 'Watch is not connected or logger not running' });
      }

      const triggerPath = path.join(WATCH_DATA_DIR, 'trigger_command.json');
      fs.writeFileSync(triggerPath, JSON.stringify({ metric, requestedAt: new Date().toISOString() }), 'utf8');

      return res.json({ success: true, message: `Trigger sent for ${metric}`, commandFile: triggerPath });
    } catch (error) {
      console.error('Error writing trigger command:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // ==================================================
  // HEART RISK PREDICTION
  // ==================================================

  app.post('/api/predictions/heart', async (req, res) => {
    try {
      const { cholesterol } = req.body || {};

      if (cholesterol === undefined || cholesterol === null || Number.isNaN(Number(cholesterol))) {
        return res.status(400).json({ success: false, error: 'cholesterol is required and must be a number' });
      }

      const predictionScript = path.join(WATCH_SCRIPTS_DIR, 'prediction.py');
      const bpPath = path.join(WATCH_DATA_DIR, 'blood_pressure.csv');
      const hrPath = path.join(WATCH_DATA_DIR, 'heart_rate.csv');

      if (!fs.existsSync(predictionScript)) {
        return res.status(500).json({ success: false, error: 'prediction.py script not found on server' });
      }
      if (!fs.existsSync(bpPath) || !fs.existsSync(hrPath)) {
        return res.status(500).json({ success: false, error: 'Required CSV data files not found' });
      }

      const args = [predictionScript, '--bp', bpPath, '--hr', hrPath, '--chol', String(cholesterol)];
      const pythonProcess = spawn(PYTHON_EXEC, args);

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', (data) => { stdout += data.toString(); });
      pythonProcess.stderr.on('data', (data) => { stderr += data.toString(); });

      const timeoutMs = 30000;
      const timeout = setTimeout(() => { if (pythonProcess.exitCode === null) pythonProcess.kill('SIGKILL'); }, timeoutMs);

      pythonProcess.on('close', (code) => {
        clearTimeout(timeout);
        if (code !== 0) {
          console.error('prediction.py exited with code', code, 'stderr:', stderr);
          return res.status(500).json({ success: false, error: 'Prediction process failed', details: stderr || stdout });
        }
        try {
          const trimmed = stdout.trim();
          const jsonStart = trimmed.indexOf('{');
          const jsonStr = jsonStart >= 0 ? trimmed.slice(jsonStart) : trimmed;
          return res.json(JSON.parse(jsonStr));
        } catch (parseErr) {
          console.error('Failed to parse prediction.py output:', parseErr, 'raw:', stdout);
          return res.status(500).json({ success: false, error: 'Failed to parse prediction output', details: stdout || stderr });
        }
      });
    } catch (error) {
      console.error('Error running heart prediction:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // ==================================================
  // DATA LIST
  // ==================================================

  app.get('/api/data/list', (req, res) => {
    try {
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

  // ==================================================
  // HELPER FUNCTIONS
  // ==================================================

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

  // ==================================================
  // SAVE HEALTH DATA TO MONGODB (called by poller & push)
  // ==================================================

  async function saveHealthDataToMongo(userId, data) {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0];
    const userOid = new mongoose.Types.ObjectId(userId);

    const saves = [];

    // Heart Rate
    if (data.heartRate && Number(data.heartRate) > 0) {
      saves.push(
        WatchHeartRate.create({
          userId: userOid, timestamp: now, date: dateStr, time: timeStr,
          bpm: Number(data.heartRate)
        }).then((doc) => {
          console.log(`  [MongoDB] [${activeUserName}] Heart Rate: ${doc.bpm} BPM saved`);
        })
      );
    }

    // Blood Pressure
    if (data.bloodPressure &&
        (Number(data.bloodPressure.systolic) > 0 || Number(data.bloodPressure.diastolic) > 0)) {
      saves.push(
        WatchBloodPressure.create({
          userId: userOid, timestamp: now, date: dateStr, time: timeStr,
          systolic: Number(data.bloodPressure.systolic),
          diastolic: Number(data.bloodPressure.diastolic)
        }).then((doc) => {
          console.log(`  [MongoDB] [${activeUserName}] Blood Pressure: ${doc.systolic}/${doc.diastolic} mmHg saved`);
        })
      );
    }

    // Stress Level
    if (data.stressLevel !== undefined && data.stressLevel !== null) {
      saves.push(
        WatchStressLevel.create({
          userId: userOid, timestamp: now, date: dateStr, time: timeStr,
          stressLevel: Number(data.stressLevel)
        }).then((doc) => {
          console.log(`  [MongoDB] [${activeUserName}] Stress Level: ${doc.stressLevel} saved`);
        })
      );
    }

    // Battery
    if (data.battery !== undefined && Number(data.battery) > 0) {
      saves.push(
        WatchBatteryLevel.create({
          userId: userOid, timestamp: now, date: dateStr, time: timeStr,
          levelPercent: Number(data.battery)
        }).then((doc) => {
          console.log(`  [MongoDB] [${activeUserName}] Battery: ${doc.levelPercent}% saved`);
        })
      );
    }

    if (saves.length > 0) {
      await Promise.all(saves);
    }
  }

  // ==================================================
  // SOCKET.IO
  // ==================================================

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    socket.emit('healthDataUpdate', healthData);

    // Allow socket clients to authenticate and link their userId
    socket.on('authenticate', async (token) => {
      try {
        const jwt = require('jsonwebtoken');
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

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });

    socket.on('requestData', () => {
      socket.emit('healthDataUpdate', healthData);
    });
  });

  // ==================================================
  // CSV POLLER – reads CSVs AND saves to MongoDB
  // ==================================================

  // Track last-processed line counts to avoid re-inserting
  const csvLineTracker = {
    heart_rate: 0,
    blood_pressure: 0,
    stress: 0,
    battery: 0,
    steps: 0
  };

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
        let val = null;
        if (idx !== -1 && idx < cols.length) { val = cols[idx]; }
        else { val = cols[cols.length - 1]; }
        const num = Number(val);
        if (Number.isFinite(num) && num > 0) return num;
      }
      return null;
    } catch (err) { return null; }
  }

  /**
   * Parse NEW lines from a CSV file that haven't been processed yet.
   * Returns array of parsed row objects (with column names from header).
   */
  function getNewCsvRows(filepath, trackerKey) {
    try {
      if (!fs.existsSync(filepath)) return [];
      const content = fs.readFileSync(filepath, 'utf8').trim();
      if (!content) return [];
      const lines = content.split('\n').filter(Boolean);
      if (lines.length < 2) return [];

      let header = lines[0].split(',').map(h => h.trim());

      // heart_rate.csv may lack headers
      if (trackerKey === 'heart_rate' && !lines[0].includes('Timestamp')) {
        header = ['Timestamp', 'Date', 'Time', 'BPM'];
        const lastProcessed = csvLineTracker[trackerKey] || 0;
        const newLines = lines.slice(lastProcessed);
        csvLineTracker[trackerKey] = lines.length;
        return newLines.map(line => {
          const cols = line.split(',').map(c => c.trim());
          const obj = {};
          header.forEach((h, i) => { obj[h] = cols[i] || ''; });
          return obj;
        });
      }

      const lastProcessed = csvLineTracker[trackerKey] || 0;
      const startIdx = lastProcessed + 1; // +1 because line 0 is the header
      if (startIdx >= lines.length) return [];

      const newLines = lines.slice(startIdx);
      csvLineTracker[trackerKey] = lines.length - 1;

      return newLines.map(line => {
        const cols = line.split(',').map(c => c.trim());
        const obj = {};
        header.forEach((h, i) => { obj[h] = cols[i] || ''; });
        return obj;
      });
    } catch (err) {
      return [];
    }
  }

  async function pollCsvFilesAndUpdate() {
    try {
      const filesDir = WATCH_DATA_DIR;

      // ── Update in-memory healthData (backward compat) ──
      const hr = readLastNonZeroValue(path.join(filesDir, 'heart_rate.csv'), 'BPM');
      if (hr !== null && Number(hr) > 0) healthData.heartRate = Number(hr);

      const bpS = readLastNonZeroValue(path.join(filesDir, 'blood_pressure.csv'), 'Systolic');
      const bpD = readLastNonZeroValue(path.join(filesDir, 'blood_pressure.csv'), 'Diastolic');
      if (bpS !== null && Number(bpS) > 0) healthData.bloodPressure.systolic = Number(bpS);
      if (bpD !== null && Number(bpD) > 0) healthData.bloodPressure.diastolic = Number(bpD);

      const stress = readLastNonZeroValue(path.join(filesDir, 'stress.csv'), 'StressLevel');
      if (stress !== null && !isNaN(Number(stress))) healthData.stressLevel = Number(stress);

      const battery = readLastNonZeroValue(path.join(filesDir, 'battery.csv'), 'Level_Percent');
      if (battery !== null && !isNaN(Number(battery))) healthData.battery = Number(battery);

      healthData.timestamp = new Date().toISOString();

      // ── Broadcast via WebSocket ──
      io.emit('healthDataUpdate', healthData);

      // ── Save NEW rows to MongoDB if a user is linked ──
      if (activeUserId) {
        const userOid = new mongoose.Types.ObjectId(activeUserId);

        // Heart rate
        const newHrRows = getNewCsvRows(path.join(filesDir, 'heart_rate.csv'), 'heart_rate');
        for (const row of newHrRows) {
          const bpm = parseInt(row.BPM);
          if (bpm > 0) {
            await WatchHeartRate.create({
              userId: userOid,
              timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(),
              date: row.Date || '', time: row.Time || '', bpm
            });
            console.log(`  [MongoDB] [${activeUserName}] Heart Rate: ${bpm} BPM → saved`);
          }
        }

        // Blood Pressure
        const newBpRows = getNewCsvRows(path.join(filesDir, 'blood_pressure.csv'), 'blood_pressure');
        for (const row of newBpRows) {
          const sys = parseInt(row.Systolic);
          const dia = parseInt(row.Diastolic);
          if (sys > 0 || dia > 0) {
            await WatchBloodPressure.create({
              userId: userOid,
              timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(),
              date: row.Date || '', time: row.Time || '', systolic: sys, diastolic: dia
            });
            console.log(`  [MongoDB] [${activeUserName}] Blood Pressure: ${sys}/${dia} mmHg → saved`);
          }
        }

        // Stress
        const newStressRows = getNewCsvRows(path.join(filesDir, 'stress.csv'), 'stress');
        for (const row of newStressRows) {
          const level = parseInt(row.StressLevel);
          if (!isNaN(level)) {
            await WatchStressLevel.create({
              userId: userOid,
              timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(),
              date: row.Date || '', time: row.Time || '', stressLevel: level
            });
            console.log(`  [MongoDB] [${activeUserName}] Stress: ${level} → saved`);
          }
        }

        // Battery
        const newBatteryRows = getNewCsvRows(path.join(filesDir, 'battery.csv'), 'battery');
        for (const row of newBatteryRows) {
          const lvl = parseInt(row.Level_Percent || row[' Level_Percent']);
          if (lvl > 0) {
            await WatchBatteryLevel.create({
              userId: userOid,
              timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(),
              date: (row.Date || row[' Date'] || '').trim(),
              time: (row.Time || row[' Time'] || '').trim(),
              levelPercent: lvl
            });
            console.log(`  [MongoDB] [${activeUserName}] Battery: ${lvl}% → saved`);
          }
        }

        // Steps
        const newStepRows = getNewCsvRows(path.join(filesDir, 'steps.csv'), 'steps');
        for (const row of newStepRows) {
          const steps = parseInt(row.Steps);
          if (steps > 0) {
            await WatchSteps.create({
              userId: userOid,
              timestamp: row.Timestamp ? new Date(row.Timestamp) : new Date(),
              date: row.Date || '', time: row.Time || '', steps
            });
            console.log(`  [MongoDB] [${activeUserName}] Steps: ${steps} → saved`);
          }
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

  // Poll CSVs every 2 seconds
  setInterval(pollCsvFilesAndUpdate, 2000);

  // ==================================================
  // ERROR HANDLER & START
  // ==================================================

  app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  server.listen(PORT, () => {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Health Monitor Backend running on http://localhost:${PORT}`);
    console.log(`WebSocket listening at ws://localhost:${PORT}`);
    console.log(`MongoDB integrated — sensor data stored per-user`);
    console.log(`${'='.repeat(60)}\n`);
    console.log('Waiting for watch data & user sessions...');
  });

})();

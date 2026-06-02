# Health Monitor Frontend

A beautiful React-based health monitoring dashboard that displays real-time health metrics from your smartwatch via Gadgetbridge.

## Features

- 📊 Real-time health metrics display
- 💓 Heart rate monitoring
- 👟 Daily steps tracking with progress bar
- 🫀 Blood pressure monitoring
- 🫁 Blood oxygen level tracking
- 😌 Stress level monitoring
- 🌡️ Temperature tracking
- 🔥 Calorie counting
- 📱 Responsive design
- 🔄 WebSocket real-time updates

## Installation

```bash
npm install
```

## Running the App

```bash
npm start
```

The app will open at `http://localhost:3000`

## Environment Variables

Create a `.env` file in the frontend directory:

```
REACT_APP_API_URL=http://localhost:5000
```

## Features Explained

### Real-time Updates
The app uses Socket.IO WebSocket connections to receive real-time health data updates from the backend whenever new data arrives from Gadgetbridge.

### Health Metrics
- **Heart Rate**: Displays current BPM with health status
- **Steps**: Shows daily step count with progress bar toward 10,000 steps goal
- **Blood Pressure**: Displays systolic/diastolic readings with health status
- **Blood Oxygen**: Tracks SpO2 percentage
- **Stress Level**: Shows current stress level (0-100)
- **Temperature**: Monitors body temperature with status
- **Calories**: Tracks burnt calories
- **Distance**: Shows distance traveled in kilometers

### Health Status Indicators
Each metric includes intelligent status indicators:
- Heart Rate: Low, Normal, Elevated, High
- Blood Pressure: Normal, Elevated, Stage 1 Hypertension, Stage 2 Hypertension
- Blood Oxygen: Good, Normal, Low, Critical
- Stress Level: Relaxed, Normal, Stressed, High Stress
- Temperature: Low, Normal, Mild Fever, High Fever

## Components

### HealthCard
Displays a single health metric with icon, value, unit, and status.

### BloodPressureCard
Specialized card for blood pressure display showing systolic and diastolic values.

### StepsProgressCard
Interactive progress card showing daily steps with progress bar and goal tracking.

## API Integration

The app connects to the backend API at `http://localhost:5000`:
- `GET /api/health` - Get current health data
- `GET /api/health/summary` - Get health summary with status
- `GET /api/health/details/:metric` - Get specific metric
- `POST /api/gadgetbridge/update` - (Used by backend from Gadgetbridge)

## WebSocket Events

- `healthDataUpdate` - Emitted when new health data arrives
- `requestData` - Client can emit to request current data

## Testing

The app includes a "Simulate Data (Testing)" button to generate random health data for testing the UI without actual smartwatch data.

## Responsive Design

The app is fully responsive and works great on:
- Desktop browsers
- Tablets
- Mobile phones

## Build for Production

```bash
npm run build
```

This creates an optimized production build in the `build/` folder.

## Troubleshooting

### App won't connect to backend
- Make sure the backend server is running on port 5000
- Check that `REACT_APP_API_URL` is set correctly
- Check browser console for error messages

### No data displaying
- Click "Simulate Data (Testing)" to test the UI
- Check that Gadgetbridge is sending data to the backend
- Verify the connection status indicator in the header

### Connection keeps disconnecting
- Ensure both frontend and backend are running
- Check network connectivity
- Check for CORS errors in browser console

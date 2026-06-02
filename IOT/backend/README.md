# Health Monitor Backend

Health monitoring backend that integrates with Gadgetbridge to receive health data from smartwatches.

## Installation

```bash
npm install
```

## Running the Server

Development mode (with auto-reload):
```bash
npm run dev
```

Production mode:
```bash
npm start
```

## API Endpoints

### 1. Update Health Data (From Gadgetbridge)
**POST** `/api/gadgetbridge/update`

This endpoint receives health data from Gadgetbridge app. Configure Gadgetbridge to send POST requests to this endpoint.

**Request Body:**
```json
{
  "steps": 5234,
  "heartRate": 72,
  "bloodPressure": {
    "systolic": 120,
    "diastolic": 80
  },
  "bloodOxygen": 98,
  "stressLevel": 25,
  "temperature": 36.8,
  "calories": 450,
  "distance": 3500
}
```

**Response:**
```json
{
  "success": true,
  "message": "Health data updated successfully",
  "data": { ... }
}
```

### 2. Get Current Health Data
**GET** `/api/health`

Returns the latest health data.

### 3. Get Specific Metric
**GET** `/api/health/details/:metric`

Get a specific health metric (steps, heartRate, bloodPressure, bloodOxygen, stressLevel, temperature, calories, distance).

### 4. Get Health Summary
**GET** `/api/health/summary`

Returns all health metrics with status and progress information.

## WebSocket Events

### Client connects
- Server sends `healthDataUpdate` event with current data

### Health data update
- Server broadcasts `healthDataUpdate` event to all connected clients when new data arrives

### Request data
- Client can emit `requestData` event to request current health data

## Gadgetbridge Configuration

To connect Gadgetbridge to this backend:

1. Install Gadgetbridge app on your Android device
2. Configure your smartwatch in Gadgetbridge
3. Set up an Intent receiver or HTTP callback to send data to:
   `POST http://YOUR_IP:5000/api/gadgetbridge/update`

4. Send health data in the format specified above

## Real-time Updates

The backend uses Socket.IO for real-time WebSocket connections. When health data is updated via the Intent API, all connected clients are notified immediately via the `healthDataUpdate` event.

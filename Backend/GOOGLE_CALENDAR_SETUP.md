# Google Calendar Integration Setup Guide

## Overview
This system integrates Google Calendar with the appointment booking system to ensure synchronization between manual bookings (web UI) and voice bookings (VAPI agent).

## Features
- ✅ Bidirectional sync between database and Google Calendar
- ✅ Real-time availability checking across both systems
- ✅ Automatic event creation/deletion
- ✅ VAPI webhook integration for voice bookings
- ✅ Conflict prevention for double-booking
- ✅ OAuth2 authentication for secure access

## Setup Instructions

### 1. Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable the **Google Calendar API**:
   - Navigate to "APIs & Services" > "Library"
   - Search for "Google Calendar API"
   - Click "Enable"

### 2. Create OAuth 2.0 Credentials

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth client ID"
3. Configure OAuth consent screen if prompted:
   - User Type: External
   - App name: CareMatrix
   - User support email: your email
   - Developer contact: your email
   - Scopes: Add `calendar` and `calendar.events`
4. Create OAuth Client ID:
   - Application type: Web application
   - Name: CareMatrix Backend
   - Authorized redirect URIs:
     - `http://localhost:4000/api/calendar/callback` (development)
     - `https://yourdomain.com/api/calendar/callback` (production)
5. Copy the **Client ID** and **Client Secret**

### 3. Update Environment Variables

Add to `Backend/.env`:

```env
GOOGLE_CLIENT_ID=your_client_id_here
GOOGLE_CLIENT_SECRET=your_client_secret_here
GOOGLE_REDIRECT_URI=http://localhost:4000/api/calendar/callback
```

### 4. Clinic Setup Flow

#### For Clinics to Connect Google Calendar:

1. Clinic logs into their dashboard
2. Goes to Profile page
3. Clicks "Connect Google Calendar" button
4. System generates OAuth URL and redirects to Google
5. Clinic authorizes CareMatrix to access their calendar
6. Google redirects back with authorization code
7. System exchanges code for access/refresh tokens
8. Tokens are securely stored in database
9. Existing appointments are automatically synced to calendar

## API Endpoints

### Calendar Management

#### Get OAuth URL
```http
POST /api/calendar/auth-url
Headers: { dtoken: "doctor_jwt_token" }
Body: { docId: "doctor_id" }
Response: { success: true, authUrl: "https://accounts.google.com/..." }
```

#### OAuth Callback (Called by Google)
```http
GET /api/calendar/callback?code=AUTH_CODE&state=DOCTOR_ID
Response: { success: true, message: "Google Calendar connected successfully" }
```

#### Get Calendar Status
```http
GET /api/calendar/status
Headers: { dtoken: "doctor_jwt_token" }
Body: { docId: "doctor_id" }
Response: { 
  success: true, 
  connected: true, 
  calendarId: "primary",
  timeZone: "America/New_York"
}
```

#### Disconnect Calendar
```http
POST /api/calendar/disconnect
Headers: { dtoken: "doctor_jwt_token" }
Body: { docId: "doctor_id" }
Response: { success: true, message: "Google Calendar disconnected" }
```

#### Manual Sync
```http
POST /api/calendar/sync
Headers: { dtoken: "doctor_jwt_token" }
Body: { docId: "doctor_id" }
Response: { 
  success: true, 
  message: "Appointments synced successfully",
  results: [...]
}
```

#### Update Calendar Settings
```http
POST /api/calendar/settings
Headers: { dtoken: "doctor_jwt_token" }
Body: { 
  docId: "doctor_id",
  timeZone: "America/Los_Angeles",
  calendarId: "primary"
}
Response: { success: true, message: "Calendar settings updated" }
```

### VAPI Webhook Endpoints

#### Book Appointment (Voice)
```http
POST /api/vapi/book-appointment
Body: {
  docId: "doctor_id",
  slotDate: "15_3_2024",
  slotTime: "14:30",
  patientEmail: "patient@example.com",
  patientName: "John Doe",
  patientPhone: "+1234567890"
}
Response: {
  success: true,
  message: "Appointment booked successfully via voice",
  appointmentId: "...",
  patientName: "John Doe",
  doctorName: "Dr. Smith",
  slotDate: "15_3_2024",
  slotTime: "14:30",
  amount: 50
}
```

#### Get Available Slots (Voice)
```http
POST /api/vapi/available-slots
Body: {
  docId: "doctor_id",
  date: "2024-03-15" (optional, defaults to today)
}
Response: {
  success: true,
  doctorName: "Dr. Smith",
  speciality: "Cardiologist",
  date: "15_3_2024",
  availableSlots: ["10:00", "10:30", "11:00", ...],
  fees: 50
}
```

#### Cancel Appointment (Voice)
```http
POST /api/vapi/cancel-appointment
Body: {
  appointmentId: "appointment_id"
}
Response: {
  success: true,
  message: "Appointment cancelled successfully"
}
```

## How It Works

### Booking Flow (Manual)

1. User selects doctor and time slot on frontend
2. Frontend calls `/api/user/book-appointment`
3. Backend checks:
   - Database `slots_booked` object
   - Google Calendar busy slots (if connected)
4. If available:
   - Creates appointment in database
   - Updates `slots_booked` in doctor model
   - Creates event in Google Calendar
   - Stores `googleEventId` in appointment
5. Returns success to user

### Booking Flow (Voice - VAPI)

1. User talks to VAPI voice agent
2. VAPI calls `/api/vapi/available-slots` to get free slots
3. User selects slot via voice
4. VAPI calls `/api/vapi/book-appointment`
5. Backend performs same checks as manual booking
6. Creates appointment in both database and calendar
7. Returns confirmation to VAPI
8. VAPI confirms to user via voice

### Cancellation Flow

1. User/Clinic cancels appointment
2. Backend:
   - Marks appointment as cancelled in database
   - Removes slot from `slots_booked`
   - Deletes event from Google Calendar using `googleEventId`
3. Slot becomes available again

### Availability Checking

The system checks availability from TWO sources:

1. **Database**: `doctor.slots_booked` object
   ```javascript
   {
     "15_3_2024": ["10:00", "10:30", "14:00"],
     "16_3_2024": ["11:00", "15:30"]
   }
   ```

2. **Google Calendar**: Busy/free query
   - Queries calendar for busy periods
   - Checks if slot overlaps with any busy time
   - Includes events created outside the system

A slot is only available if BOTH sources show it as free.

## Data Synchronization

### Appointment Model Fields
```javascript
{
  // ... existing fields
  googleEventId: String,        // Google Calendar event ID
  syncedToCalendar: Boolean     // Sync status flag
}
```

### Doctor Model Fields
```javascript
{
  // ... existing fields
  googleCalendar: {
    connected: Boolean,
    accessToken: String,
    refreshToken: String,
    expiryDate: Number,
    calendarId: String,          // Default: "primary"
    timeZone: String             // Default: "America/New_York"
  }
}
```

## Token Refresh

The system automatically refreshes expired access tokens:

1. Before each calendar operation, checks token expiry
2. If expired, uses refresh token to get new access token
3. Updates tokens in database
4. Proceeds with calendar operation

## Error Handling

- If calendar API fails, booking still succeeds in database
- Appointments can be manually synced later
- Failed syncs are logged for debugging
- System gracefully degrades if calendar is disconnected

## Security

- OAuth2 for secure authentication
- Tokens encrypted in database
- Refresh tokens never exposed to frontend
- Doctor-specific token isolation
- HTTPS required in production

## Testing

### Test Calendar Connection

1. Create test clinic account
2. Connect Google Calendar
3. Book appointment manually
4. Check Google Calendar for event
5. Book appointment via VAPI webhook
6. Verify no double-booking
7. Cancel appointment
8. Verify event deleted from calendar

### Test VAPI Integration

Use Postman or curl:

```bash
# Get available slots
curl -X POST http://localhost:4000/api/vapi/available-slots \
  -H "Content-Type: application/json" \
  -d '{"docId": "DOCTOR_ID", "date": "2024-03-15"}'

# Book appointment
curl -X POST http://localhost:4000/api/vapi/book-appointment \
  -H "Content-Type: application/json" \
  -d '{
    "docId": "DOCTOR_ID",
    "slotDate": "15_3_2024",
    "slotTime": "14:30",
    "patientEmail": "test@example.com",
    "patientName": "Test Patient",
    "patientPhone": "+1234567890"
  }'
```

## Troubleshooting

### "Calendar not connected" error
- Clinic needs to authorize Google Calendar in profile
- Check if tokens are stored in database

### "Token expired" error
- System should auto-refresh
- If persists, disconnect and reconnect calendar

### Double-booking still happening
- Verify both database and calendar checks are running
- Check if calendar connection is active
- Review logs for API errors

### VAPI bookings not syncing
- Verify webhook URL is correct in VAPI dashboard
- Check if VAPI has correct endpoint URLs
- Review server logs for webhook errors

## Production Deployment

1. Update `GOOGLE_REDIRECT_URI` in .env to production URL
2. Add production redirect URI in Google Cloud Console
3. Use HTTPS for all calendar operations
4. Set up monitoring for sync failures
5. Configure VAPI webhook URL to production endpoint
6. Test end-to-end flow in production

## Support

For issues or questions:
- Check server logs: `Backend/logs/`
- Review Google Calendar API quotas
- Verify OAuth consent screen is published
- Test with Google Calendar API Explorer

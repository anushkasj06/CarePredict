# Google Calendar Demo Setup (Prototype Mode)

## Quick Setup for Demo/Prototype

For demo purposes, we use a single Google Calendar with credentials stored in `.env` file. This is much simpler than OAuth flow and works for all doctors.

## Step 1: Get Google Calendar Credentials

### Option A: Using OAuth 2.0 Playground (Easiest)

1. Go to [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground/)

2. Click the gear icon (⚙️) in top right

3. Check "Use your own OAuth credentials"

4. Enter your OAuth Client ID and Client Secret (from Google Cloud Console)

5. In Step 1, select:
   - `https://www.googleapis.com/auth/calendar`
   - `https://www.googleapis.com/auth/calendar.events`

6. Click "Authorize APIs"

7. Sign in with the Google account that has the calendar you want to use

8. In Step 2, click "Exchange authorization code for tokens"

9. Copy the tokens:
   - `access_token` → GOOGLE_DEMO_ACCESS_TOKEN
   - `refresh_token` → GOOGLE_DEMO_REFRESH_TOKEN

### Option B: Manual OAuth Flow

1. Create OAuth credentials in Google Cloud Console
2. Use the authorization URL to get code
3. Exchange code for tokens
4. Save tokens to .env

## Step 2: Update .env File

Add these to `Backend/.env`:

```env
# Google Calendar Integration (Demo/Prototype Mode)
GOOGLE_CLIENT_ID=your_client_id_from_google_cloud
GOOGLE_CLIENT_SECRET=your_client_secret_from_google_cloud
GOOGLE_REDIRECT_URI=http://localhost:4000/api/calendar/callback

# Demo Calendar Credentials
GOOGLE_DEMO_ACCESS_TOKEN=ya29.a0AfB_byC...  (from OAuth Playground)
GOOGLE_DEMO_REFRESH_TOKEN=1//0gXXXXXXXXX...  (from OAuth Playground)
GOOGLE_DEMO_EXPIRY_DATE=
GOOGLE_DEMO_CALENDAR_ID=primary
GOOGLE_DEMO_TIMEZONE=America/New_York
```

## Step 3: Test the Integration

1. Start the backend server:
```bash
cd Backend
npm start
```

2. Book an appointment through the web UI

3. Check your Google Calendar - the appointment should appear!

4. Try booking via VAPI voice agent - it should also sync

5. Cancel an appointment - it should be removed from calendar

## How It Works

- **Single Calendar**: All doctors share one Google Calendar (for demo)
- **Automatic Sync**: Every booking creates a calendar event
- **Conflict Prevention**: System checks both database AND calendar
- **Event Details**: Each event includes patient name, doctor name, time, etc.
- **No OAuth Flow**: No need for clinics to connect their calendar

## Benefits for Demo

✅ **Simple Setup**: Just add tokens to .env
✅ **Works Immediately**: No OAuth flow needed
✅ **All Doctors**: Works for any doctor in the system
✅ **Real Calendar**: Uses actual Google Calendar
✅ **Full Features**: Sync, conflict prevention, deletion all work

## Production Migration

When ready for production, you can:
1. Switch to per-doctor OAuth flow
2. Each clinic connects their own calendar
3. Remove demo credentials from .env
4. Use the full OAuth implementation

## Troubleshooting

### "Calendar not configured" message
- Check if GOOGLE_DEMO_ACCESS_TOKEN and GOOGLE_DEMO_REFRESH_TOKEN are set in .env
- Restart the backend server after adding credentials

### "Token expired" error
- Refresh tokens should auto-refresh
- If not working, get new tokens from OAuth Playground

### Events not appearing in calendar
- Check the calendar ID (default is "primary")
- Verify the Google account has calendar access
- Check server logs for errors

## Security Note

⚠️ **For Demo Only**: Storing credentials in .env is fine for demo/prototype but not recommended for production. For production, use proper OAuth flow where each clinic connects their own calendar.

## Quick Test

To verify it's working:

```bash
# Check if demo calendar is configured
curl http://localhost:4000/api/calendar/status

# Should return: { connected: true } if configured
```

---

**Setup Time**: ~5 minutes
**Works For**: All doctors in the system
**Perfect For**: Demo, prototype, hackathon presentation

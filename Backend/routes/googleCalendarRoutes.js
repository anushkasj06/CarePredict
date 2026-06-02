import express from 'express'
import {
  getGoogleAuthUrl,
  handleGoogleCallback,
  disconnectGoogleCalendar,
  getCalendarStatus,
  syncAppointments,
  getAvailableSlots,
  updateCalendarSettings
} from '../controllers/googleCalendarController.js'
import authDoctor from '../middlewares/authDoctor.js'

const googleCalendarRouter = express.Router()

// Get OAuth URL for clinic to authorize Google Calendar
googleCalendarRouter.post('/auth-url', authDoctor, getGoogleAuthUrl)

// Handle OAuth callback (this will be called by Google after authorization)
googleCalendarRouter.get('/callback', handleGoogleCallback)

// Disconnect Google Calendar
googleCalendarRouter.post('/disconnect', authDoctor, disconnectGoogleCalendar)

// Get calendar connection status
googleCalendarRouter.get('/status', authDoctor, getCalendarStatus)

// Manually sync appointments to calendar
googleCalendarRouter.post('/sync', authDoctor, syncAppointments)

// Get available slots (considering both DB and Google Calendar)
googleCalendarRouter.post('/available-slots', getAvailableSlots)

// Update calendar settings
googleCalendarRouter.post('/settings', authDoctor, updateCalendarSettings)

export default googleCalendarRouter

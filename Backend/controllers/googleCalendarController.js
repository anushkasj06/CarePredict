import { getAuthUrl, getTokensFromCode, syncAppointmentsToCalendar, getAvailableSlots as getCalendarSlots } from '../services/googleCalendarService.js'
import doctorModel from '../models/doctorModel.js'

// Get Google OAuth URL for clinic to authorize
export const getGoogleAuthUrl = async (req, res) => {
  try {
    const { docId } = req.body
    
    // Store docId in state parameter to retrieve after OAuth callback
    const authUrl = getAuthUrl() + `&state=${docId}`
    
    res.json({ success: true, authUrl })
  } catch (error) {
    console.error('Error generating auth URL:', error)
    res.json({ success: false, message: error.message })
  }
}

// Handle Google OAuth callback and save tokens
export const handleGoogleCallback = async (req, res) => {
  try {
    const { code, state: docId } = req.query
    
    if (!code || !docId) {
      return res.json({ success: false, message: 'Missing authorization code or doctor ID' })
    }
    
    // Exchange code for tokens
    const tokens = await getTokensFromCode(code)
    
    // Save tokens to doctor record
    await doctorModel.findByIdAndUpdate(docId, {
      'googleCalendar.connected': true,
      'googleCalendar.accessToken': tokens.access_token,
      'googleCalendar.refreshToken': tokens.refresh_token,
      'googleCalendar.expiryDate': tokens.expiry_date
    })
    
    // Sync existing appointments to calendar
    try {
      await syncAppointmentsToCalendar(docId)
    } catch (syncError) {
      console.error('Error syncing appointments:', syncError)
    }
    
    res.json({ success: true, message: 'Google Calendar connected successfully' })
  } catch (error) {
    console.error('Error handling OAuth callback:', error)
    res.json({ success: false, message: error.message })
  }
}

// Disconnect Google Calendar
export const disconnectGoogleCalendar = async (req, res) => {
  try {
    const { docId } = req.body
    
    await doctorModel.findByIdAndUpdate(docId, {
      'googleCalendar.connected': false,
      'googleCalendar.accessToken': null,
      'googleCalendar.refreshToken': null,
      'googleCalendar.expiryDate': null
    })
    
    res.json({ success: true, message: 'Google Calendar disconnected' })
  } catch (error) {
    console.error('Error disconnecting calendar:', error)
    res.json({ success: false, message: error.message })
  }
}

// Get calendar connection status
export const getCalendarStatus = async (req, res) => {
  try {
    const { docId } = req.body
    
    const doctor = await doctorModel.findById(docId).select('googleCalendar')
    
    res.json({
      success: true,
      connected: doctor.googleCalendar?.connected || false,
      calendarId: doctor.googleCalendar?.calendarId || 'primary',
      timeZone: doctor.googleCalendar?.timeZone || 'America/New_York'
    })
  } catch (error) {
    console.error('Error getting calendar status:', error)
    res.json({ success: false, message: error.message })
  }
}

// Manually sync appointments to calendar
export const syncAppointments = async (req, res) => {
  try {
    const { docId } = req.body
    
    const results = await syncAppointmentsToCalendar(docId)
    
    res.json({
      success: true,
      message: 'Appointments synced successfully',
      results
    })
  } catch (error) {
    console.error('Error syncing appointments:', error)
    res.json({ success: false, message: error.message })
  }
}

// Get available slots (considering both DB and Google Calendar)
export const getAvailableSlots = async (req, res) => {
  try {
    const { docId, daysAhead } = req.body
    
    const slots = await getCalendarSlots(docId, daysAhead || 7)
    
    res.json({ success: true, slots })
  } catch (error) {
    console.error('Error getting available slots:', error)
    res.json({ success: false, message: error.message })
  }
}

// Update calendar settings (timezone, calendar ID)
export const updateCalendarSettings = async (req, res) => {
  try {
    const { docId, timeZone, calendarId } = req.body
    
    const updateFields = {}
    if (timeZone) updateFields['googleCalendar.timeZone'] = timeZone
    if (calendarId) updateFields['googleCalendar.calendarId'] = calendarId
    
    await doctorModel.findByIdAndUpdate(docId, updateFields)
    
    res.json({ success: true, message: 'Calendar settings updated' })
  } catch (error) {
    console.error('Error updating calendar settings:', error)
    res.json({ success: false, message: error.message })
  }
}

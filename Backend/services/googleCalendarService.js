import { google } from 'googleapis'
import doctorModel from '../models/doctorModel.js'

// For demo/prototype: Use single calendar credentials from .env
const getCalendarClient = () => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
  
  // Use demo credentials from .env
  if (process.env.GOOGLE_DEMO_ACCESS_TOKEN && process.env.GOOGLE_DEMO_REFRESH_TOKEN) {
    oauth2Client.setCredentials({
      access_token: process.env.GOOGLE_DEMO_ACCESS_TOKEN,
      refresh_token: process.env.GOOGLE_DEMO_REFRESH_TOKEN,
      expiry_date: process.env.GOOGLE_DEMO_EXPIRY_DATE ? parseInt(process.env.GOOGLE_DEMO_EXPIRY_DATE) : undefined
    })
  }
  
  return google.calendar({ version: 'v3', auth: oauth2Client })
}

// Check if demo calendar is configured
export const isDemoCalendarConfigured = () => {
  return !!(process.env.GOOGLE_DEMO_ACCESS_TOKEN && process.env.GOOGLE_DEMO_REFRESH_TOKEN)
}

// Create appointment event in Google Calendar (Demo version - uses single calendar for all doctors)
export const createCalendarEvent = async (docId, appointmentData) => {
  try {
    if (!isDemoCalendarConfigured()) {
      console.log('Demo calendar not configured, skipping calendar sync')
      return null
    }

    const calendar = getCalendarClient()
    
    // Parse slot date and time
    const [day, month, year] = appointmentData.slotDate.split('_')
    const [hours, minutes] = appointmentData.slotTime.split(':')
    
    const startDateTime = new Date(year, month - 1, day, hours, minutes)
    const endDateTime = new Date(startDateTime.getTime() + 30 * 60000) // 30 minutes
    
    const event = {
      summary: `Appointment: ${appointmentData.userData.name}`,
      description: `Patient: ${appointmentData.userData.name}\nEmail: ${appointmentData.userData.email}\nPhone: ${appointmentData.userData.phone || 'N/A'}\nAmount: $${appointmentData.amount}\nAppointment ID: ${appointmentData._id}\nDoctor: ${appointmentData.docData.name}`,
      start: {
        dateTime: startDateTime.toISOString(),
        timeZone: process.env.GOOGLE_DEMO_TIMEZONE || 'America/New_York'
      },
      end: {
        dateTime: endDateTime.toISOString(),
        timeZone: process.env.GOOGLE_DEMO_TIMEZONE || 'America/New_York'
      },
      attendees: [
        { email: appointmentData.userData.email }
      ],
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 24 * 60 },
          { method: 'popup', minutes: 30 }
        ]
      },
      extendedProperties: {
        private: {
          appointmentId: appointmentData._id.toString(),
          docId: docId,
          source: 'carematrix'
        }
      }
    }
    
    const response = await calendar.events.insert({
      calendarId: process.env.GOOGLE_DEMO_CALENDAR_ID || 'primary',
      resource: event,
      sendUpdates: 'all'
    })
    
    console.log('Calendar event created:', response.data.id)
    return response.data.id
  } catch (error) {
    console.error('Error creating calendar event:', error.message)
    // Don't throw error - allow booking to succeed even if calendar fails
    return null
  }
}

// Delete appointment event from Google Calendar
export const deleteCalendarEvent = async (docId, eventId) => {
  try {
    if (!isDemoCalendarConfigured() || !eventId) {
      return false
    }

    const calendar = getCalendarClient()
    
    await calendar.events.delete({
      calendarId: process.env.GOOGLE_DEMO_CALENDAR_ID || 'primary',
      eventId: eventId,
      sendUpdates: 'all'
    })
    
    console.log('Calendar event deleted:', eventId)
    return true
  } catch (error) {
    console.error('Error deleting calendar event:', error.message)
    return false
  }
}

// Get busy slots from Google Calendar
export const getBusySlots = async (docId, startDate, endDate) => {
  try {
    if (!isDemoCalendarConfigured()) {
      return []
    }

    const calendar = getCalendarClient()
    
    const response = await calendar.freebusy.query({
      resource: {
        timeMin: startDate.toISOString(),
        timeMax: endDate.toISOString(),
        items: [{ id: process.env.GOOGLE_DEMO_CALENDAR_ID || 'primary' }]
      }
    })
    
    const calendarId = process.env.GOOGLE_DEMO_CALENDAR_ID || 'primary'
    const busySlots = response.data.calendars[calendarId]?.busy || []
    
    return busySlots
  } catch (error) {
    console.error('Error fetching busy slots:', error.message)
    return []
  }
}

// Check if a specific slot is available in Google Calendar
export const isSlotAvailable = async (docId, slotDate, slotTime) => {
  try {
    if (!isDemoCalendarConfigured()) {
      return true // If calendar not configured, rely on database only
    }

    const [day, month, year] = slotDate.split('_')
    const [hours, minutes] = slotTime.split(':')
    
    const slotStart = new Date(year, month - 1, day, hours, minutes)
    const slotEnd = new Date(slotStart.getTime() + 30 * 60000)
    
    const busySlots = await getBusySlots(docId, slotStart, slotEnd)
    
    // Check if slot overlaps with any busy period
    for (const busy of busySlots) {
      const busyStart = new Date(busy.start)
      const busyEnd = new Date(busy.end)
      
      if (slotStart < busyEnd && slotEnd > busyStart) {
        return false // Slot is busy
      }
    }
    
    return true // Slot is available
  } catch (error) {
    console.error('Error checking slot availability:', error.message)
    return true // If check fails, allow booking (rely on database)
  }
}

// Get available time slots considering both database and Google Calendar
export const getAvailableSlots = async (docId, daysAhead = 7) => {
  try {
    const doctor = await doctorModel.findById(docId)
    const today = new Date()
    const endDate = new Date(today)
    endDate.setDate(today.getDate() + daysAhead)
    
    // Get busy slots from Google Calendar if configured
    let calendarBusySlots = []
    if (isDemoCalendarConfigured()) {
      try {
        calendarBusySlots = await getBusySlots(docId, today, endDate)
      } catch (error) {
        console.error('Failed to fetch calendar busy slots:', error.message)
      }
    }
    
    const availableSlots = []
    
    for (let i = 0; i < daysAhead; i++) {
      const currentDate = new Date(today)
      currentDate.setDate(today.getDate() + i)
      
      const daySlots = []
      const startHour = i === 0 && today.getHours() >= 10 ? today.getHours() + 1 : 10
      const startMinute = i === 0 && today.getHours() >= 10 ? (today.getMinutes() > 30 ? 0 : 30) : 0
      
      currentDate.setHours(startHour, startMinute, 0, 0)
      const endTime = new Date(currentDate)
      endTime.setHours(21, 0, 0, 0)
      
      while (currentDate < endTime) {
        const slotTime = currentDate.toLocaleTimeString('en-US', { 
          hour: '2-digit', 
          minute: '2-digit',
          hour12: false 
        })
        
        const day = currentDate.getDate()
        const month = currentDate.getMonth() + 1
        const year = currentDate.getFullYear()
        const slotDate = `${day}_${month}_${year}`
        
        // Check database slots_booked
        const isBookedInDB = doctor.slots_booked[slotDate]?.includes(slotTime)
        
        // Check Google Calendar busy slots
        const slotStart = new Date(currentDate)
        const slotEnd = new Date(currentDate.getTime() + 30 * 60000)
        
        const isBookedInCalendar = calendarBusySlots.some(busy => {
          const busyStart = new Date(busy.start)
          const busyEnd = new Date(busy.end)
          return slotStart < busyEnd && slotEnd > busyStart
        })
        
        if (!isBookedInDB && !isBookedInCalendar) {
          daySlots.push({
            dateTime: new Date(currentDate),
            time: slotTime,
            date: slotDate
          })
        }
        
        currentDate.setMinutes(currentDate.getMinutes() + 30)
      }
      
      if (daySlots.length > 0) {
        availableSlots.push(daySlots)
      }
    }
    
    return availableSlots
  } catch (error) {
    console.error('Error getting available slots:', error.message)
    throw error
  }
}

// Legacy OAuth functions (kept for future production use)
export const getAuthUrl = () => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
  
  const scopes = [
    'https://www.googleapis.com/auth/calendar',
    'https://www.googleapis.com/auth/calendar.events'
  ]
  
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent'
  })
}

export const getTokensFromCode = async (code) => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
  const { tokens } = await oauth2Client.getToken(code)
  return tokens
}

export const syncAppointmentsToCalendar = async (docId) => {
  try {
    if (!isDemoCalendarConfigured()) {
      return { message: 'Demo calendar not configured' }
    }

    const appointmentModel = (await import('../models/appointmentModel.js')).default
    const appointments = await appointmentModel.find({
      docId,
      cancelled: false,
      isCompleted: false
    })
    
    const syncResults = []
    
    for (const appointment of appointments) {
      try {
        if (!appointment.googleEventId) {
          const eventId = await createCalendarEvent(docId, appointment)
          if (eventId) {
            await appointmentModel.findByIdAndUpdate(appointment._id, {
              googleEventId: eventId,
              syncedToCalendar: true
            })
            syncResults.push({ appointmentId: appointment._id, status: 'synced', eventId })
          } else {
            syncResults.push({ appointmentId: appointment._id, status: 'skipped' })
          }
        } else {
          syncResults.push({ appointmentId: appointment._id, status: 'already_synced' })
        }
      } catch (error) {
        syncResults.push({ appointmentId: appointment._id, status: 'error', error: error.message })
      }
    }
    
    return syncResults
  } catch (error) {
    console.error('Error syncing appointments:', error.message)
    throw error
  }
}

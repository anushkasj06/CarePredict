import appointmentModel from '../models/appointmentModel.js'
import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import { createCalendarEvent, isSlotAvailable } from '../services/googleCalendarService.js'

// VAPI webhook to handle voice-based appointment bookings
export const handleVapiBooking = async (req, res) => {
  try {
    const { 
      userId, 
      docId, 
      slotDate, 
      slotTime, 
      patientName, 
      patientEmail, 
      patientPhone 
    } = req.body
    
    // Validate required fields
    if (!docId || !slotDate || !slotTime) {
      return res.json({ 
        success: false, 
        message: "Missing required booking information" 
      })
    }
    
    // Get doctor data
    const docData = await doctorModel.findById(docId)
    if (!docData) {
      return res.json({ success: false, message: "Doctor not found" })
    }
    
    // Check if doctor is available
    if (!docData.available) {
      return res.json({ success: false, message: "Doctor is not available" })
    }
    
    // Check Google Calendar availability if connected
    if (docData.googleCalendar && docData.googleCalendar.connected) {
      try {
        const isAvailable = await isSlotAvailable(docId, slotDate, slotTime)
        if (!isAvailable) {
          return res.json({ 
            success: false, 
            message: "Slot not available in calendar" 
          })
        }
      } catch (calendarError) {
        console.error('Calendar check failed:', calendarError)
      }
    }
    
    // Check database slot availability
    let slots_booked = docData.slots_booked || {}
    if (slots_booked[slotDate] && slots_booked[slotDate].includes(slotTime)) {
      return res.json({ success: false, message: "Slot already booked" })
    }
    
    // Find or create user
    let userData
    if (userId) {
      userData = await userModel.findById(userId).select('-password')
    } else if (patientEmail) {
      // Try to find user by email
      userData = await userModel.findOne({ email: patientEmail }).select('-password')
      
      // If user doesn't exist, create a minimal user record
      if (!userData) {
        const newUser = new userModel({
          name: patientName || 'Guest Patient',
          email: patientEmail,
          phone: patientPhone || '',
          password: Math.random().toString(36).slice(-8), // Random password
          walletAddress: '0x0000000000000000000000000000000000000000', // Placeholder
          address: { line1: '', line2: '' }
        })
        await newUser.save()
        userData = await userModel.findById(newUser._id).select('-password')
      }
    } else {
      return res.json({ 
        success: false, 
        message: "Patient email or user ID required" 
      })
    }
    
    // Update slots_booked
    if (!slots_booked[slotDate]) {
      slots_booked[slotDate] = []
    }
    slots_booked[slotDate].push(slotTime)
    
    // Create appointment
    const appointmentData = {
      userId: userData._id,
      docId,
      userData: userData.toObject(),
      docData: {
        name: docData.name,
        image: docData.image,
        speciality: docData.speciality,
        degree: docData.degree,
        experience: docData.experience,
        about: docData.about,
        fees: docData.fees,
        address: docData.address
      },
      amount: docData.fees,
      slotTime,
      slotDate,
      date: Date.now(),
      payment: false, // Voice bookings default to unpaid
      cancelled: false,
      isCompleted: false
    }
    
    const newAppointment = new appointmentModel(appointmentData)
    await newAppointment.save()
    
    // Update doctor's slots_booked
    await doctorModel.findByIdAndUpdate(docId, { slots_booked })
    
    // Create Google Calendar event if connected
    if (docData.googleCalendar && docData.googleCalendar.connected) {
      try {
        const eventId = await createCalendarEvent(docId, {
          ...appointmentData,
          _id: newAppointment._id
        })
        await appointmentModel.findByIdAndUpdate(newAppointment._id, {
          googleEventId: eventId,
          syncedToCalendar: true
        })
      } catch (calendarError) {
        console.error('Failed to create calendar event:', calendarError)
      }
    }
    
    res.json({ 
      success: true, 
      message: "Appointment booked successfully via voice",
      appointmentId: newAppointment._id,
      patientName: userData.name,
      doctorName: docData.name,
      slotDate,
      slotTime,
      amount: docData.fees
    })
    
  } catch (error) {
    console.error('VAPI booking error:', error)
    res.json({ success: false, message: error.message })
  }
}

// Get available slots for VAPI to query
export const getAvailableSlotsForVapi = async (req, res) => {
  try {
    const { docId, date } = req.body
    
    if (!docId) {
      return res.json({ success: false, message: "Doctor ID required" })
    }
    
    const docData = await doctorModel.findById(docId)
    if (!docData) {
      return res.json({ success: false, message: "Doctor not found" })
    }
    
    // Parse date or use today
    const targetDate = date ? new Date(date) : new Date()
    const day = targetDate.getDate()
    const month = targetDate.getMonth() + 1
    const year = targetDate.getFullYear()
    const slotDate = `${day}_${month}_${year}`
    
    // Generate time slots for the day
    const slots = []
    const startHour = 10
    const endHour = 21
    
    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute of [0, 30]) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
        
        // Check if slot is booked in database
        const isBookedInDB = docData.slots_booked[slotDate]?.includes(timeString)
        
        if (!isBookedInDB) {
          // Check Google Calendar if connected
          let isAvailableInCalendar = true
          if (docData.googleCalendar && docData.googleCalendar.connected) {
            try {
              isAvailableInCalendar = await isSlotAvailable(docId, slotDate, timeString)
            } catch (error) {
              console.error('Calendar check failed:', error)
            }
          }
          
          if (isAvailableInCalendar) {
            slots.push(timeString)
          }
        }
      }
    }
    
    res.json({
      success: true,
      doctorName: docData.name,
      speciality: docData.speciality,
      date: slotDate,
      availableSlots: slots,
      fees: docData.fees
    })
    
  } catch (error) {
    console.error('Error getting slots for VAPI:', error)
    res.json({ success: false, message: error.message })
  }
}

// Cancel appointment via VAPI
export const cancelVapiBooking = async (req, res) => {
  try {
    const { appointmentId } = req.body
    
    if (!appointmentId) {
      return res.json({ success: false, message: "Appointment ID required" })
    }
    
    const appointment = await appointmentModel.findById(appointmentId)
    if (!appointment) {
      return res.json({ success: false, message: "Appointment not found" })
    }
    
    // Mark as cancelled
    await appointmentModel.findByIdAndUpdate(appointmentId, { cancelled: true })
    
    // Remove from doctor's slots_booked
    const doctor = await doctorModel.findById(appointment.docId)
    let slots_booked = doctor.slots_booked
    if (slots_booked[appointment.slotDate]) {
      slots_booked[appointment.slotDate] = slots_booked[appointment.slotDate].filter(
        time => time !== appointment.slotTime
      )
      if (slots_booked[appointment.slotDate].length === 0) {
        delete slots_booked[appointment.slotDate]
      }
    }
    await doctorModel.findByIdAndUpdate(appointment.docId, { slots_booked })
    
    // Delete from Google Calendar if synced
    if (appointment.googleEventId && doctor.googleCalendar && doctor.googleCalendar.connected) {
      try {
        const { deleteCalendarEvent } = await import('../services/googleCalendarService.js')
        await deleteCalendarEvent(appointment.docId, appointment.googleEventId)
      } catch (error) {
        console.error('Failed to delete calendar event:', error)
      }
    }
    
    res.json({ 
      success: true, 
      message: "Appointment cancelled successfully" 
    })
    
  } catch (error) {
    console.error('VAPI cancellation error:', error)
    res.json({ success: false, message: error.message })
  }
}

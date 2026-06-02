import express from 'express'
import { 
  handleVapiBooking, 
  getAvailableSlotsForVapi, 
  cancelVapiBooking 
} from '../controllers/vapiWebhookController.js'

const vapiRouter = express.Router()

// VAPI webhook endpoints (no auth required as VAPI will call these)
vapiRouter.post('/book-appointment', handleVapiBooking)
vapiRouter.post('/available-slots', getAvailableSlotsForVapi)
vapiRouter.post('/cancel-appointment', cancelVapiBooking)

export default vapiRouter

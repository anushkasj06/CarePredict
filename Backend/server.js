// Load .env FIRST (side-effect module) so env vars are available to all imports
import './config/env.js'
import express from 'express'
import cors from 'cors'
import { createServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'
import connectDB from './config/mongodb.js'
import connectCloudinary from './config/cloudinary.js'
import seedTestAccounts from './config/seedTestAccounts.js'
import adminRouter from './routes/adminRoutes.js'
import doctorRouter from './routes/doctorRoutes.js'
import userRouter from './routes/userRoute.js'
import googleCalendarRouter from './routes/googleCalendarRoutes.js'
import vapiRouter from './routes/vapiWebhookRoutes.js'
import { iotRouter, setupIOT } from './routes/iotRoutes.js'

const app = express()
const httpServer = createServer(app)
const io = new SocketIOServer(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
})

const port = process.env.PORT || 4000
connectDB().then(() => seedTestAccounts())
connectCloudinary()

app.use(express.json())
app.use(cors())

// Existing routes
app.use('/api/admin', adminRouter)
app.use('/api/doctor', doctorRouter)
app.use('/api/user', userRouter)
app.use('/api/calendar', googleCalendarRouter)
app.use('/api/vapi', vapiRouter)

// IOT / Watch routes
app.use('/api/iot', iotRouter)

app.get('/', (req, res) => {
      res.send('API WORKING')
})

// Start Socket.IO + CSV poller for IOT
setupIOT(io)

httpServer.listen(port, () => console.log("Server Started on port", port))
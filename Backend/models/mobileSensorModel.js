import mongoose from 'mongoose'

const mobileSensorSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user',
    required: true
  },
  motion: {
    x: Number,
    y: Number,
    z: Number,
    timestamp: Number
  },
  position: {
    latitude: Number,
    longitude: Number,
    accuracy: Number,
    altitude: Number,
    speed: Number,
    timestamp: Number
  },
  deviceInfo: {
    platform: String,
    operatingSystem: String,
    osVersion: String,
    model: String,
    manufacturer: String,
    isVirtual: Boolean
  },
  raw: {
    type: Object
  }
}, { timestamps: true })

const mobileSensorModel = mongoose.models.mobileSensor || mongoose.model('mobileSensor', mobileSensorSchema)

export default mobileSensorModel

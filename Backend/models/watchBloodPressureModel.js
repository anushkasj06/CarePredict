import mongoose from 'mongoose';

const bloodPressureSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user',
    required: true,
    index: true
  },
  timestamp: { type: Date, required: true },
  date: { type: String },
  time: { type: String },
  systolic: { type: Number, required: true },
  diastolic: { type: Number, required: true }
}, {
  timestamps: true,
  collection: 'watch_blood_pressures'
});

bloodPressureSchema.index({ userId: 1, timestamp: -1 });

const WatchBloodPressure = mongoose.model('WatchBloodPressure', bloodPressureSchema);
export default WatchBloodPressure;

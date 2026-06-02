import mongoose from 'mongoose';

const batteryLevelSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user',
    required: true,
    index: true
  },
  timestamp: { type: Date, required: true },
  date: { type: String },
  time: { type: String },
  levelPercent: { type: Number, required: true }
}, {
  timestamps: true,
  collection: 'watch_battery_levels'
});

batteryLevelSchema.index({ userId: 1, timestamp: -1 });

const WatchBatteryLevel = mongoose.model('WatchBatteryLevel', batteryLevelSchema);
export default WatchBatteryLevel;

const mongoose = require('mongoose');

const heartRateSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user',
    required: true,
    index: true
  },
  timestamp: { type: Date, required: true },
  date: { type: String },
  time: { type: String },
  bpm: { type: Number, required: true }
}, {
  timestamps: true,
  collection: 'watch_heart_rates'
});

// Compound index for efficient per-user time-range queries
heartRateSchema.index({ userId: 1, timestamp: -1 });

module.exports = mongoose.model('WatchHeartRate', heartRateSchema);

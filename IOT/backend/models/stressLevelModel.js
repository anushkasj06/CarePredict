const mongoose = require('mongoose');

const stressLevelSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user',
    required: true,
    index: true
  },
  timestamp: { type: Date, required: true },
  date: { type: String },
  time: { type: String },
  stressLevel: { type: Number, required: true }
}, {
  timestamps: true,
  collection: 'watch_stress_levels'
});

stressLevelSchema.index({ userId: 1, timestamp: -1 });

module.exports = mongoose.model('WatchStressLevel', stressLevelSchema);

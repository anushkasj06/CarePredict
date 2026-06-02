const mongoose = require('mongoose');

const stepsSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user',
    required: true,
    index: true
  },
  timestamp: { type: Date, required: true },
  date: { type: String },
  time: { type: String },
  steps: { type: Number, required: true }
}, {
  timestamps: true,
  collection: 'watch_steps'
});

stepsSchema.index({ userId: 1, timestamp: -1 });

module.exports = mongoose.model('WatchSteps', stepsSchema);

// backend/models/Show.js
const mongoose = require('mongoose');

const ShowSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, unique: true, required: true },
    description: String,
    hosts: [String],
    coverImageUrl: String,
    schedule: {
      dayOfWeek: { type: Number, min: 0, max: 6 }, // 0=Sun ... 6=Sat
      startTime: String, // "21:00"
      endTime: String,   // "23:00"
      timezone: { type: String, default: 'America/Los_Angeles' }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Show', ShowSchema);

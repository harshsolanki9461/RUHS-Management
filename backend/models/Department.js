const mongoose = require('mongoose');

// avgConsultMinutes is used to estimate wait time for patients viewing
// the live board from home (waitingCount * avgConsultMinutes)
const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    isEmergencyActive: { type: Boolean, default: false },
    lastTokenNumber: { type: Number, default: 0 },
    avgConsultMinutes: { type: Number, default: 8 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Department', departmentSchema);

const mongoose = require('mongoose');

// type: 'normal' = regular queue (served by token number)
// type: 'emergency' = always served before normal tokens
// status: 'paused' is used only for a normal-queue patient who was
//   mid-consultation when an emergency interrupted the department
const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: { type: Number, required: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    patientName: { type: String, required: true },
    type: { type: String, enum: ['normal', 'emergency'], default: 'normal' },
    severity: { type: String, enum: ['critical', 'urgent', null], default: null },
    status: {
      type: String,
      enum: ['waiting', 'in-consultation', 'completed', 'paused'],
      default: 'waiting'
    },
    declaredAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Token', tokenSchema);

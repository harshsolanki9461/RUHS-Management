const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    status: { type: String, enum: ['available', 'break', 'off'], default: 'off' },
    shiftStart: { type: String, default: '09:00' },
    shiftEnd: { type: String, default: '17:00' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Doctor', doctorSchema);

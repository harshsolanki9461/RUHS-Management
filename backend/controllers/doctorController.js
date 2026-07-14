const Doctor = require('../models/Doctor');
const { getIO } = require('../sockets/socketHandler');
const { isDemoMode } = require('../config/runtime');
const demoStore = require('../services/demoStore');

// GET /api/doctors?department=<id>
exports.getDoctors = async (req, res) => {
  try {
    if (isDemoMode()) {
      const filter = {};
      if (req.query.department) filter.department = req.query.department;
      return res.json(demoStore.listDoctors(filter));
    }

    const filter = {};
    if (req.query.department) filter.department = req.query.department;
    const doctors = await Doctor.find(filter);
    res.json(doctors);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/doctors
exports.createDoctor = async (req, res) => {
  try {
    if (isDemoMode()) {
      const doctor = demoStore.createDoctor(req.body);
      return res.status(201).json(doctor);
    }

    const doctor = await Doctor.create(req.body);
    res.status(201).json(doctor);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// PUT /api/doctors/:id/status  { status: 'available' | 'break' | 'off' }
// This is what answers "is the surgery doctor even here today" from the
// patient board -- staff just tap a status button.
exports.updateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['available', 'break', 'off'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    if (isDemoMode()) {
      const doctor = demoStore.updateDoctorStatus(req.params.id, status);
      getIO().emit('doctor-status-update', doctor);
      return res.json(doctor);
    }

    const doctor = await Doctor.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    getIO().emit('doctor-status-update', doctor);
    res.json(doctor);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

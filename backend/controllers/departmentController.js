const Department = require('../models/Department');
const Token = require('../models/Token');
const Doctor = require('../models/Doctor');
const { isDemoMode } = require('../config/runtime');
const demoStore = require('../services/demoStore');

// GET /api/departments -- list every department with live stats attached.
// This is what the patient-facing board polls/refreshes on.
exports.getDepartments = async (req, res) => {
  try {
    if (isDemoMode()) {
      return res.json(demoStore.listDepartments());
    }

    const departments = await Department.find();

    const result = await Promise.all(
      departments.map(async (dept) => {
        const doctors = await Doctor.find({ department: dept._id });
        const waitingCount = await Token.countDocuments({
          department: dept._id,
          type: 'normal',
          status: 'waiting'
        });
        const currentServingToken = await Token.findOne({
          department: dept._id,
          status: 'in-consultation'
        }).sort('-updatedAt');
        const availableDoctors = await Doctor.countDocuments({
          department: dept._id,
          status: 'available'
        });
        const totalDoctors = doctors.length;
        const doctorList = doctors.map((doctor) => ({
          _id: doctor._id,
          name: doctor.name,
          status: doctor.status,
          shiftStart: doctor.shiftStart,
          shiftEnd: doctor.shiftEnd
        }));
        const doctorTimings = [...new Set(doctors.map((doctor) => `${doctor.shiftStart} - ${doctor.shiftEnd}`))];

        return {
          _id: dept._id,
          name: dept.name,
          slug: dept.slug,
          isEmergencyActive: dept.isEmergencyActive,
          currentServing: currentServingToken ? currentServingToken.tokenNumber : null,
          waitingCount,
          availableDoctors,
          totalDoctors,
          doctorAvailable: availableDoctors > 0,
          doctors: doctorList,
          doctorTimings,
          estimatedWaitMinutes: waitingCount * dept.avgConsultMinutes
        };
      })
    );

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/departments
exports.createDepartment = async (req, res) => {
  try {
    if (isDemoMode()) {
      const dept = demoStore.createDepartment(req.body);
      return res.status(201).json(dept);
    }

    const { name, slug, avgConsultMinutes } = req.body;
    const dept = await Department.create({ name, slug, avgConsultMinutes });
    res.status(201).json(dept);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

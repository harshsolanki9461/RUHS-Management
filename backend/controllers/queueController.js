const Token = require('../models/Token');
const Department = require('../models/Department');
const { getIO } = require('../sockets/socketHandler');
const { isDemoMode } = require('../config/runtime');
const demoStore = require('../services/demoStore');

/**
 * Builds a live snapshot of a department's queue and pushes it to
 * every connected client over the 'queue-update' socket event.
 */
async function broadcastQueueUpdate(departmentId) {
  const snapshot = await buildQueueSnapshot(departmentId);
  getIO().emit('queue-update', snapshot);
  return snapshot;
}

async function buildQueueSnapshot(departmentId) {
  if (isDemoMode()) {
    return demoStore.getQueueSnapshot(departmentId);
  }

  const dept = await Department.findById(departmentId);
  const waitingTokens = await Token.find({
    department: departmentId,
    type: 'normal',
    status: 'waiting'
  }).sort('tokenNumber');

  const currentServing = await Token.findOne({
    department: departmentId,
    status: 'in-consultation'
  }).sort('-updatedAt');

  const emergencyTokens = await Token.find({
    department: departmentId,
    type: 'emergency',
    status: { $in: ['waiting', 'in-consultation'] }
  }).sort({ severity: 1, declaredAt: 1 });

  return {
    departmentId,
    isEmergencyActive: emergencyTokens.length > 0,
    currentServing: currentServing ? currentServing.tokenNumber : null,
    waitingCount: waitingTokens.length,
    estimatedWaitMinutes: waitingTokens.length * (dept ? dept.avgConsultMinutes : 8),
    waitingTokens: waitingTokens.map((t) => ({
      tokenNumber: t.tokenNumber,
      patientName: t.patientName
    })),
    emergencyTokens: emergencyTokens.map((t) => ({
      _id: t._id,
      tokenNumber: t.tokenNumber,
      patientName: t.patientName,
      severity: t.severity,
      status: t.status
    }))
  };
}

// POST /api/queue/token  { departmentId, patientName }
exports.issueToken = async (req, res) => {
  try {
    const { departmentId, patientName } = req.body;

    if (isDemoMode()) {
      const result = demoStore.issueToken(departmentId, patientName);
      getIO().emit('queue-update', result.snapshot);
      return res.status(201).json({
        tokenNumber: result.token.tokenNumber,
        queuePosition: result.snapshot.waitingCount,
        estimatedWaitMinutes: result.snapshot.estimatedWaitMinutes
      });
    }

    const dept = await Department.findById(departmentId);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    dept.lastTokenNumber += 1;
    await dept.save();

    const token = await Token.create({
      tokenNumber: dept.lastTokenNumber,
      department: departmentId,
      patientName,
      type: 'normal',
      status: 'waiting'
    });

    const snapshot = await broadcastQueueUpdate(departmentId);

    res.status(201).json({
      tokenNumber: token.tokenNumber,
      queuePosition: snapshot.waitingCount,
      estimatedWaitMinutes: snapshot.estimatedWaitMinutes
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// GET /api/queue/:departmentId  -- read-only snapshot, no broadcast
exports.getQueueStatus = async (req, res) => {
  try {
    const snapshot = await buildQueueSnapshot(req.params.departmentId);
    res.json(snapshot);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// POST /api/queue/call-next  { departmentId }
//
// This is the priority-interrupt logic:
//   1. Whoever was being served is marked completed.
//   2. Emergency tokens are ALWAYS checked first. Critical beats urgent;
//      within the same severity, first declared is served first.
//   3. Only if there is no waiting emergency does the normal queue advance,
//      strictly in token order.
exports.callNext = async (req, res) => {
  try {
    const { departmentId } = req.body;

    if (isDemoMode()) {
      const result = demoStore.callNext(departmentId);
      getIO().emit('queue-update', result.snapshot);
      return res.json(result);
    }

    await Token.findOneAndUpdate(
      { department: departmentId, status: 'in-consultation' },
      { status: 'completed' }
    );

    let next = await Token.findOne({
      department: departmentId,
      type: 'emergency',
      status: 'waiting',
      severity: 'critical'
    }).sort('declaredAt');

    if (!next) {
      next = await Token.findOne({
        department: departmentId,
        type: 'emergency',
        status: 'waiting',
        severity: 'urgent'
      }).sort('declaredAt');
    }

    if (!next) {
      next = await Token.findOne({
        department: departmentId,
        type: 'normal',
        status: 'waiting'
      }).sort('tokenNumber');
    }

    if (!next) {
      const snapshot = await broadcastQueueUpdate(departmentId);
      return res.json({ message: 'Queue is empty', next: null, snapshot });
    }

    next.status = 'in-consultation';
    await next.save();

    const snapshot = await broadcastQueueUpdate(departmentId);
    res.json({ next, snapshot });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// POST /api/queue/emergency  { departmentId, patientName, severity }
//
// Declaring an emergency does two things at once:
//   - If a normal-queue patient was mid-consultation, their token is
//     marked 'paused' (not lost) so they resume from the front later.
//   - A new emergency token is created and the department flag flips on,
//     which is what triggers the red banner on the live board.
exports.declareEmergency = async (req, res) => {
  try {
    const { departmentId, patientName, severity } = req.body;

    if (isDemoMode()) {
      const result = demoStore.declareEmergency(departmentId, patientName, severity);
      getIO().emit('queue-update', result.snapshot);
      getIO().emit('emergency-declared', { departmentId, token: result.token });
      return res.status(201).json({ token: result.token, snapshot: result.snapshot });
    }

    const dept = await Department.findById(departmentId);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    await Token.findOneAndUpdate(
      { department: departmentId, status: 'in-consultation', type: 'normal' },
      { status: 'paused' }
    );

    dept.lastTokenNumber += 1;
    dept.isEmergencyActive = true;
    await dept.save();

    const emergencyToken = await Token.create({
      tokenNumber: dept.lastTokenNumber,
      department: departmentId,
      patientName,
      type: 'emergency',
      severity: severity === 'critical' ? 'critical' : 'urgent',
      status: 'waiting'
    });

    const snapshot = await broadcastQueueUpdate(departmentId);
    getIO().emit('emergency-declared', { departmentId, token: emergencyToken });

    res.status(201).json({ token: emergencyToken, snapshot });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// POST /api/queue/emergency/:tokenId/resolve
//
// Marks one emergency token done. Only flips isEmergencyActive back off
// (and resumes the paused normal-queue patient) once NO emergency tokens
// remain waiting or in consultation for that department -- this is what
// lets two emergencies stack without one resolve accidentally reopening
// the normal queue too early.
exports.resolveEmergency = async (req, res) => {
  try {
    const { tokenId } = req.params;

    if (isDemoMode()) {
      const result = demoStore.resolveEmergency(tokenId);
      getIO().emit('queue-update', result.snapshot);
      if (result.remainingEmergencies === 0) {
        getIO().emit('emergency-resolved', { departmentId: result.snapshot.departmentId });
      }
      return res.json(result);
    }

    const token = await Token.findById(tokenId);
    if (!token) return res.status(404).json({ message: 'Token not found' });

    token.status = 'completed';
    await token.save();

    const departmentId = token.department;
    const remainingEmergencies = await Token.countDocuments({
      department: departmentId,
      type: 'emergency',
      status: { $in: ['waiting', 'in-consultation'] }
    });

    if (remainingEmergencies === 0) {
      await Department.findByIdAndUpdate(departmentId, { isEmergencyActive: false });

      await Token.findOneAndUpdate(
        { department: departmentId, status: 'paused', type: 'normal' },
        { status: 'in-consultation' }
      );

      getIO().emit('emergency-resolved', { departmentId });
    }

    const snapshot = await broadcastQueueUpdate(departmentId);
    res.json({ message: 'Emergency resolved', remainingEmergencies, snapshot });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

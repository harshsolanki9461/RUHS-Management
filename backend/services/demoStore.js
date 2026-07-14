const mongoose = require('mongoose');

let demoState = null;

function now() {
  return new Date().toISOString();
}

function createId() {
  return new mongoose.Types.ObjectId().toString();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function touch(record) {
  record.updatedAt = now();
  return record;
}

function stockStatus(item) {
  if (item.quantity === 0) return 'out-of-stock';
  if (item.quantity <= item.lowStockThreshold) return 'low-stock';
  return 'in-stock';
}

function createInitialState() {
  const timestamp = now();

  const departments = [
    { _id: createId(), name: 'General OPD', slug: 'general-opd', avgConsultMinutes: 6 },
    { _id: createId(), name: 'Surgery', slug: 'surgery', avgConsultMinutes: 15 },
    { _id: createId(), name: 'Orthopedics', slug: 'orthopedics', avgConsultMinutes: 10 },
    { _id: createId(), name: 'Pediatrics', slug: 'pediatrics', avgConsultMinutes: 8 }
  ].map((dept) => ({
    ...dept,
    isEmergencyActive: false,
    lastTokenNumber: 0,
    createdAt: timestamp,
    updatedAt: timestamp
  }));

  const departmentBySlug = Object.fromEntries(departments.map((dept) => [dept.slug, dept._id]));

  const doctors = [
    { name: 'Dr. Sharma', department: departmentBySlug['general-opd'], status: 'available' },
    { name: 'Dr. Verma', department: departmentBySlug['surgery'], status: 'off' },
    { name: 'Dr. Singh', department: departmentBySlug['orthopedics'], status: 'break' },
    { name: 'Dr. Gupta', department: departmentBySlug['pediatrics'], status: 'available' }
  ].map((doctor) => ({
    _id: createId(),
    shiftStart: '09:00',
    shiftEnd: '17:00',
    createdAt: timestamp,
    updatedAt: timestamp,
    ...doctor
  }));

  const inventory = [
    {
      name: 'Paracetamol 500mg',
      category: 'medicine',
      department: departmentBySlug['general-opd'],
      quantity: 120,
      unit: 'strips',
      lowStockThreshold: 20
    },
    {
      name: 'Surgical bandages',
      category: 'supply',
      department: departmentBySlug['surgery'],
      quantity: 4,
      unit: 'rolls',
      lowStockThreshold: 10
    },
    {
      name: 'IV fluid bags',
      category: 'supply',
      department: departmentBySlug['surgery'],
      quantity: 0,
      unit: 'bags',
      lowStockThreshold: 5
    },
    {
      name: 'Antiseptic solution',
      category: 'medicine',
      department: departmentBySlug['orthopedics'],
      quantity: 30,
      unit: 'bottles',
      lowStockThreshold: 8
    }
  ].map((item) => ({
    _id: createId(),
    createdAt: timestamp,
    updatedAt: timestamp,
    ...item
  }));

  return { departments, doctors, inventory, tokens: [] };
}

function readState() {
  if (!demoState) {
    demoState = createInitialState();
  }

  return demoState;

}

function withState(mutator) {
  const state = readState();
  const result = mutator(state);
  return clone(result);
}

function findDepartment(state, departmentId) {
  return state.departments.find((dept) => dept._id === departmentId);
}

function buildQueueSnapshot(state, departmentId) {
  const dept = findDepartment(state, departmentId);
  const waitingTokens = state.tokens
    .filter((token) => token.department === departmentId && token.type === 'normal' && token.status === 'waiting')
    .sort((a, b) => a.tokenNumber - b.tokenNumber);
  const currentServing = state.tokens
    .filter((token) => token.department === departmentId && token.status === 'in-consultation')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0] || null;
  const emergencyTokens = state.tokens
    .filter(
      (token) =>
        token.department === departmentId &&
        token.type === 'emergency' &&
        ['waiting', 'in-consultation'].includes(token.status)
    )
    .sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
      return new Date(a.declaredAt).getTime() - new Date(b.declaredAt).getTime();
    });

  return {
    departmentId,
    isEmergencyActive: emergencyTokens.length > 0,
    currentServing: currentServing ? currentServing.tokenNumber : null,
    waitingCount: waitingTokens.length,
    estimatedWaitMinutes: waitingTokens.length * (dept ? dept.avgConsultMinutes : 8),
    waitingTokens: waitingTokens.map((token) => ({
      tokenNumber: token.tokenNumber,
      patientName: token.patientName
    })),
    emergencyTokens: emergencyTokens.map((token) => ({
      _id: token._id,
      tokenNumber: token.tokenNumber,
      patientName: token.patientName,
      severity: token.severity,
      status: token.status
    }))
  };
}

function listDepartments() {
  const state = readState();

  return state.departments.map((dept) => {
    const queueSnapshot = buildQueueSnapshot(state, dept._id);
    const departmentDoctors = state.doctors.filter((doctor) => doctor.department === dept._id);
    const availableDoctors = departmentDoctors.filter((doctor) => doctor.status === 'available').length;
    const totalDoctors = departmentDoctors.length;
    const doctorTimings = [
      ...new Set(
        departmentDoctors
          .map((doctor) => `${doctor.shiftStart} - ${doctor.shiftEnd}`)
      )
    ];
    const doctors = departmentDoctors.map((doctor) => ({
      _id: doctor._id,
      name: doctor.name,
      status: doctor.status,
      shiftStart: doctor.shiftStart,
      shiftEnd: doctor.shiftEnd
    }));

    return {
      _id: dept._id,
      name: dept.name,
      slug: dept.slug,
      isEmergencyActive: dept.isEmergencyActive,
      currentServing: queueSnapshot.currentServing,
      waitingCount: queueSnapshot.waitingCount,
      availableDoctors,
      totalDoctors,
      doctorAvailable: availableDoctors > 0,
      doctors,
      doctorTimings,
      estimatedWaitMinutes: queueSnapshot.estimatedWaitMinutes
    };
  });
}

function createDepartment(payload) {
  return withState((state) => {
    const department = {
      _id: createId(),
      name: payload.name,
      slug: payload.slug,
      isEmergencyActive: false,
      lastTokenNumber: 0,
      avgConsultMinutes: payload.avgConsultMinutes || 8,
      createdAt: now(),
      updatedAt: now()
    };

    state.departments.push(department);
    return department;
  });
}

function getQueueSnapshot(departmentId) {
  const state = readState();
  return buildQueueSnapshot(state, departmentId);
}

function issueToken(departmentId, patientName) {
  return withState((state) => {
    const dept = findDepartment(state, departmentId);
    if (!dept) throw new Error('Department not found');

    dept.lastTokenNumber += 1;
    touch(dept);

    const token = {
      _id: createId(),
      tokenNumber: dept.lastTokenNumber,
      department: departmentId,
      patientName,
      type: 'normal',
      severity: null,
      status: 'waiting',
      declaredAt: now(),
      createdAt: now(),
      updatedAt: now()
    };

    state.tokens.push(token);
    const snapshot = buildQueueSnapshot(state, departmentId);
    return { token, snapshot };
  });
}

function callNext(departmentId) {
  return withState((state) => {
    const dept = findDepartment(state, departmentId);
    if (!dept) throw new Error('Department not found');

    const currentServing = state.tokens.find((token) => token.department === departmentId && token.status === 'in-consultation');
    if (currentServing) {
      currentServing.status = 'completed';
      touch(currentServing);
    }

    const emergencies = state.tokens.filter(
      (token) => token.department === departmentId && token.type === 'emergency' && token.status === 'waiting'
    );
    emergencies.sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
      return new Date(a.declaredAt).getTime() - new Date(b.declaredAt).getTime();
    });

    let next = emergencies[0];
    if (!next) {
      next = state.tokens
        .filter((token) => token.department === departmentId && token.type === 'normal' && token.status === 'waiting')
        .sort((a, b) => a.tokenNumber - b.tokenNumber)[0];
    }

    if (!next) {
      const snapshot = buildQueueSnapshot(state, departmentId);
      return { message: 'Queue is empty', next: null, snapshot };
    }

    next.status = 'in-consultation';
    touch(next);

    const snapshot = buildQueueSnapshot(state, departmentId);
    return { next, snapshot };
  });
}

function declareEmergency(departmentId, patientName, severity) {
  return withState((state) => {
    const dept = findDepartment(state, departmentId);
    if (!dept) throw new Error('Department not found');

    const interrupted = state.tokens.find(
      (token) => token.department === departmentId && token.type === 'normal' && token.status === 'in-consultation'
    );
    if (interrupted) {
      interrupted.status = 'paused';
      touch(interrupted);
    }

    dept.lastTokenNumber += 1;
    dept.isEmergencyActive = true;
    touch(dept);

    const emergencyToken = {
      _id: createId(),
      tokenNumber: dept.lastTokenNumber,
      department: departmentId,
      patientName,
      type: 'emergency',
      severity: severity === 'critical' ? 'critical' : 'urgent',
      status: 'waiting',
      declaredAt: now(),
      createdAt: now(),
      updatedAt: now()
    };

    state.tokens.push(emergencyToken);
    const snapshot = buildQueueSnapshot(state, departmentId);
    return { token: emergencyToken, snapshot };
  });
}

function resolveEmergency(tokenId) {
  return withState((state) => {
    const token = state.tokens.find((entry) => entry._id === tokenId);
    if (!token) throw new Error('Token not found');

    token.status = 'completed';
    touch(token);

    const departmentId = token.department;
    const remainingEmergencies = state.tokens.filter(
      (entry) =>
        entry.department === departmentId &&
        entry.type === 'emergency' &&
        ['waiting', 'in-consultation'].includes(entry.status)
    ).length;

    if (remainingEmergencies === 0) {
      const dept = findDepartment(state, departmentId);
      if (dept) {
        dept.isEmergencyActive = false;
        touch(dept);
      }

      const pausedNormal = state.tokens.find(
        (entry) => entry.department === departmentId && entry.type === 'normal' && entry.status === 'paused'
      );
      if (pausedNormal) {
        pausedNormal.status = 'in-consultation';
        touch(pausedNormal);
      }
    }

    const snapshot = buildQueueSnapshot(state, departmentId);
    return { message: 'Emergency resolved', remainingEmergencies, snapshot };
  });
}

function listDoctors(filter = {}) {
  const state = readState();
  return state.doctors.filter((doctor) => {
    if (filter.department && doctor.department !== filter.department) return false;
    return true;
  });
}

function createDoctor(payload) {
  return withState((state) => {
    if (!payload.name || !payload.department) {
      throw new Error('name and department are required');
    }

    const doctor = {
      _id: createId(),
      name: payload.name,
      department: payload.department,
      status: payload.status || 'off',
      shiftStart: payload.shiftStart || '09:00',
      shiftEnd: payload.shiftEnd || '17:00',
      createdAt: now(),
      updatedAt: now()
    };

    state.doctors.push(doctor);
    return doctor;
  });
}

function updateDoctorStatus(doctorId, status) {
  return withState((state) => {
    const doctor = state.doctors.find((entry) => entry._id === doctorId);
    if (!doctor) throw new Error('Doctor not found');
    if (!['available', 'break', 'off'].includes(status)) throw new Error('Invalid status');

    doctor.status = status;
    touch(doctor);
    return doctor;
  });
}

function listInventory(filter = {}) {
  const state = readState();
  return state.inventory
    .filter((item) => {
      if (filter.department && item.department !== filter.department) return false;
      return true;
    })
    .map((item) => ({ ...item, stockStatus: stockStatus(item) }));
}

function createItem(payload) {
  return withState((state) => {
    const item = {
      _id: createId(),
      name: payload.name,
      category: payload.category || 'general',
      department: payload.department || null,
      quantity: Number(payload.quantity || 0),
      unit: payload.unit || 'units',
      lowStockThreshold: Number(payload.lowStockThreshold || 10),
      createdAt: now(),
      updatedAt: now()
    };

    state.inventory.push(item);
    return item;
  });
}

function updateItem(itemId, patch) {
  return withState((state) => {
    const item = state.inventory.find((entry) => entry._id === itemId);
    if (!item) throw new Error('Item not found');

    Object.assign(item, patch);
    if (patch.quantity !== undefined) item.quantity = Number(patch.quantity);
    if (patch.lowStockThreshold !== undefined) item.lowStockThreshold = Number(patch.lowStockThreshold);
    touch(item);
    return item;
  });
}

function deleteItem(itemId) {
  return withState((state) => {
    const index = state.inventory.findIndex((entry) => entry._id === itemId);
    if (index === -1) throw new Error('Item not found');
    state.inventory.splice(index, 1);
    return { message: 'Deleted' };
  });
}

function seedDemoData() {
  const initialState = createInitialState();
  demoState = initialState;
  return clone(initialState);
}

module.exports = {
  createDepartment,
  createDoctor,
  createItem,
  deleteItem,
  declareEmergency,
  getQueueSnapshot,
  issueToken,
  listDepartments,
  listDoctors,
  listInventory,
  callNext,
  resolveEmergency,
  seedDemoData,
  updateDoctorStatus,
  updateItem
};
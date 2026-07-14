import React from 'react';

// The signature element of the patient view: a transit-board style
// "now serving" display, the same mental model as the physical token
// boards outside real hospital OPDs.
export default function DepartmentBoard({ dept }) {
  const doctorAvailable = dept.doctorAvailable ?? dept.availableDoctors > 0;
  const doctorTimings = dept.doctorTimings || [];
  const timingLabel = doctorTimings.length > 0 ? doctorTimings.join(', ') : 'Hours not set';
  const doctors = dept.doctors || [];

  return (
    <div className={`board-card ${dept.isEmergencyActive ? 'board-card-emergency' : ''}`}>
      {dept.isEmergencyActive && (
        <div className="emergency-ribbon">EMERGENCY IN PROGRESS — QUEUE PAUSED</div>
      )}
      <div className="board-card-header">
        <span className="board-dept-name">{dept.name}</span>
        <span className={`status-dot ${dept.availableDoctors > 0 ? 'status-dot-available' : 'status-dot-off'}`} />
      </div>
      <div className="board-now-serving">
        <span className="board-label">NOW SERVING</span>
        <span className="board-number">{dept.currentServing ?? '—'}</span>
      </div>
      <div className="board-stats">
        <div>
          <span className="board-stat-value">{dept.waitingCount}</span>
          <span className="board-stat-label">waiting</span>
        </div>
        <div>
          <span className="board-stat-value">{dept.estimatedWaitMinutes}m</span>
          <span className="board-stat-label">est. wait</span>
        </div>
        <div>
          <span className="board-stat-value">{dept.availableDoctors}/{dept.totalDoctors}</span>
          <span className="board-stat-label">doctors in</span>
        </div>
      </div>
      <div className="board-doctor-status">
        <span className={`board-doctor-pill ${doctorAvailable ? 'board-doctor-pill-available' : 'board-doctor-pill-off'}`}>
          {doctorAvailable ? 'Doctor available' : 'Doctor not available'}
        </span>
        <span className="board-doctor-hours">Timings: {timingLabel}</span>
        <div className="board-doctor-list">
          {doctors.length > 0 ? (
            doctors.map((doctor) => (
              <div key={doctor._id} className="board-doctor-row">
                <span className="board-doctor-name">{doctor.name}</span>
                <span className={`board-doctor-state board-doctor-state-${doctor.status}`}>
                  {doctor.status}
                </span>
                <span className="board-doctor-time">
                  {doctor.shiftStart} - {doctor.shiftEnd}
                </span>
              </div>
            ))
          ) : (
            <span className="board-doctor-hours">No doctors listed</span>
          )}
        </div>
      </div>
    </div>
  );
}

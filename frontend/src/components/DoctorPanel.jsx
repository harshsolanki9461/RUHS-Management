import React, { useState, useEffect } from 'react';
import api from '../api.js';
import socket from '../socket.js';

const STATUSES = ['available', 'break', 'off'];

// Solves "is the doctor even here today" -- staff tap one button to
// update status, patients see it live on the board.
export default function DoctorPanel({ departmentId }) {
  const [doctors, setDoctors] = useState([]);

  const loadDoctors = async () => {
    const res = await api.get('/doctors', { params: { department: departmentId } });
    setDoctors(res.data);
  };

  useEffect(() => {
    loadDoctors();
    socket.on('doctor-status-update', loadDoctors);
    return () => socket.off('doctor-status-update', loadDoctors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departmentId]);

  const setStatus = async (doctorId, status) => {
    await api.put(`/doctors/${doctorId}/status`, { status });
  };

  return (
    <div className="doctor-panel">
      <h3>Doctors</h3>
      <ul className="doctor-list">
        {doctors.map((doc) => (
          <li key={doc._id} className="doctor-item">
            <div className="doctor-item-main">
              <span className="doctor-name">{doc.name}</span>
              <span className="doctor-shift">Shift {doc.shiftStart} - {doc.shiftEnd}</span>
            </div>
            <div className="doctor-item-actions">
              <div className={`doctor-current-status doctor-current-status-${doc.status}`}>{doc.status}</div>
              <div className="doctor-status-buttons">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    className={`status-btn status-btn-${s} ${doc.status === s ? 'status-btn-active' : ''}`}
                    onClick={() => setStatus(doc._id, s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </li>
        ))}
        {doctors.length === 0 && <li className="muted">No doctors added for this department</li>}
      </ul>
    </div>
  );
}

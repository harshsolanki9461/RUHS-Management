import React, { useState, useEffect } from 'react';
import DepartmentBoard from './DepartmentBoard.jsx';
import api from '../api.js';
import socket from '../socket.js';

// What a patient sees from home: a token-request form plus a live board
// per department, so they can check before they travel -- this is the
// core problem the project was built to solve.
export default function PatientView({ departments, refreshDepartments }) {
  const [tokenForm, setTokenForm] = useState({ departmentId: '', patientName: '' });
  const [lastIssued, setLastIssued] = useState(null);

  useEffect(() => {
    refreshDepartments();
    socket.on('queue-update', refreshDepartments);
    socket.on('emergency-declared', refreshDepartments);
    socket.on('emergency-resolved', refreshDepartments);
    socket.on('doctor-status-update', refreshDepartments);
    return () => {
      socket.off('queue-update', refreshDepartments);
      socket.off('emergency-declared', refreshDepartments);
      socket.off('emergency-resolved', refreshDepartments);
      socket.off('doctor-status-update', refreshDepartments);
    };
  }, [refreshDepartments]);

  const handleIssueToken = async (e) => {
    e.preventDefault();
    if (!tokenForm.departmentId || !tokenForm.patientName) return;
    const res = await api.post('/queue/token', tokenForm);
    setLastIssued(res.data);
    setTokenForm({ ...tokenForm, patientName: '' });
    refreshDepartments();
  };

  return (
    <div className="patient-view">
      <section className="token-form-card">
        <h2>Get a token</h2>
        <form onSubmit={handleIssueToken} className="token-form">
          <select
            value={tokenForm.departmentId}
            onChange={(e) => setTokenForm({ ...tokenForm, departmentId: e.target.value })}
            required
          >
            <option value="">Select department</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Patient name"
            value={tokenForm.patientName}
            onChange={(e) => setTokenForm({ ...tokenForm, patientName: e.target.value })}
            required
          />
          <button type="submit">Take token</button>
        </form>
        {lastIssued && (
          <p className="token-confirmation">
            Your token is <strong>{lastIssued.tokenNumber}</strong> — {lastIssued.queuePosition} ahead of
            you, ~{lastIssued.estimatedWaitMinutes} min estimated wait.
          </p>
        )}
      </section>

      <section className="board-grid">
        {departments.map((d) => (
          <DepartmentBoard key={d._id} dept={d} />
        ))}
      </section>
    </div>
  );
}

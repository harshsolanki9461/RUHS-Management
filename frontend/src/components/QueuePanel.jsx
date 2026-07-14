import React, { useState, useEffect } from 'react';
import api from '../api.js';
import socket from '../socket.js';

// Staff-facing controls: call next, see who is waiting, declare an
// emergency. This is where the priority-interrupt logic gets triggered.
export default function QueuePanel({ departmentId, refreshDepartments }) {
  const [status, setStatus] = useState(null);
  const [emergencyForm, setEmergencyForm] = useState({ patientName: '', severity: 'urgent' });

  const loadStatus = async () => {
    const res = await api.get(`/queue/${departmentId}`);
    setStatus(res.data);
  };

  useEffect(() => {
    loadStatus();
    const handler = (payload) => {
      if (payload.departmentId === departmentId) setStatus(payload);
    };
    socket.on('queue-update', handler);
    return () => socket.off('queue-update', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departmentId]);

  const callNext = async () => {
    await api.post('/queue/call-next', { departmentId });
    refreshDepartments();
  };

  const resolveEmergency = async (tokenId) => {
    await api.post(`/queue/emergency/${tokenId}/resolve`);
    refreshDepartments();
  };

  const declareEmergency = async (e) => {
    e.preventDefault();
    await api.post('/queue/emergency', { departmentId, ...emergencyForm });
    setEmergencyForm({ patientName: '', severity: 'urgent' });
    refreshDepartments();
  };

  if (!status) return <p>Loading queue…</p>;

  return (
    <div className="queue-panel">
      {status.isEmergencyActive && (
        <div className="emergency-ribbon emergency-ribbon-panel">EMERGENCY ACTIVE — NORMAL QUEUE PAUSED</div>
      )}

      <div className="queue-summary">
        <div>
          <span className="board-stat-value">{status.currentServing ?? '—'}</span>
          <span className="board-stat-label">now serving</span>
        </div>
        <div>
          <span className="board-stat-value">{status.waitingCount}</span>
          <span className="board-stat-label">waiting</span>
        </div>
        <button className="primary-btn" onClick={callNext}>
          Call next
        </button>
      </div>

      {status.emergencyTokens.length > 0 && (
        <div className="emergency-active-list">
          <h3>Active emergencies</h3>
          <ul>
            {status.emergencyTokens.map((t) => (
              <li key={t._id} className="emergency-active-item">
                <span>
                  #{t.tokenNumber} — {t.patientName} ({t.severity}, {t.status})
                </span>
                <button className="resolve-btn" onClick={() => resolveEmergency(t._id)}>
                  Resolve
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="queue-list">
        <h3>Waiting</h3>
        <ul>
          {status.waitingTokens.map((t) => (
            <li key={t.tokenNumber}>
              #{t.tokenNumber} — {t.patientName}
            </li>
          ))}
          {status.waitingTokens.length === 0 && <li className="muted">No one waiting</li>}
        </ul>
      </div>

      <form className="emergency-form" onSubmit={declareEmergency}>
        <h3>Declare emergency</h3>
        <input
          type="text"
          placeholder="Patient name"
          value={emergencyForm.patientName}
          onChange={(e) => setEmergencyForm({ ...emergencyForm, patientName: e.target.value })}
          required
        />
        <select
          value={emergencyForm.severity}
          onChange={(e) => setEmergencyForm({ ...emergencyForm, severity: e.target.value })}
        >
          <option value="critical">Critical</option>
          <option value="urgent">Urgent</option>
        </select>
        <button type="submit" className="emergency-btn">
          Declare emergency
        </button>
      </form>
    </div>
  );
}

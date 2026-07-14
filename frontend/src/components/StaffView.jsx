import React, { useState } from 'react';
import QueuePanel from './QueuePanel.jsx';
import InventoryPanel from './InventoryPanel.jsx';
import DoctorPanel from './DoctorPanel.jsx';

export default function StaffView({ departments, refreshDepartments }) {
  const [selectedDept, setSelectedDept] = useState('');
  const [tab, setTab] = useState('queue');

  return (
    <div className="staff-view">
      <div className="staff-controls">
        <select value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
          <option value="">Select department</option>
          {departments.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>
        <div className="staff-tabs">
          <button className={tab === 'queue' ? 'tab-btn-active' : ''} onClick={() => setTab('queue')}>
            Queue
          </button>
          <button className={tab === 'inventory' ? 'tab-btn-active' : ''} onClick={() => setTab('inventory')}>
            Inventory
          </button>
          <button className={tab === 'doctors' ? 'tab-btn-active' : ''} onClick={() => setTab('doctors')}>
            Doctors
          </button>
        </div>
      </div>

      {!selectedDept && (
        <p className="staff-empty">Select a department to manage its queue, inventory, and doctors.</p>
      )}

      {selectedDept && tab === 'queue' && (
        <QueuePanel departmentId={selectedDept} refreshDepartments={refreshDepartments} />
      )}
      {selectedDept && tab === 'inventory' && <InventoryPanel departmentId={selectedDept} />}
      {selectedDept && tab === 'doctors' && <DoctorPanel departmentId={selectedDept} />}
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar.jsx';
import PatientView from './components/PatientView.jsx';
import StaffView from './components/StaffView.jsx';
import api from './api.js';

export default function App() {
  const [view, setView] = useState('patient');
  const [departments, setDepartments] = useState([]);

  const loadDepartments = useCallback(async () => {
    try {
      const res = await api.get('/departments');
      setDepartments(res.data);
    } catch (err) {
      console.error('Failed to load departments', err);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  return (
    <div className="app-shell">
      <Navbar view={view} setView={setView} />
      <main className="app-main">
        {view === 'patient' ? (
          <PatientView departments={departments} refreshDepartments={loadDepartments} />
        ) : (
          <StaffView departments={departments} refreshDepartments={loadDepartments} />
        )}
      </main>
    </div>
  );
}

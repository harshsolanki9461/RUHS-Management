import React from 'react';

export default function Navbar({ view, setView }) {
  return (
    <header className="navbar">
      <div className="navbar-brand">
        <span className="navbar-mark">+</span>
        <div>
          <div className="navbar-title">City Hospital</div>
          <div className="navbar-subtitle">Live department status</div>
        </div>
      </div>
      <div className="navbar-tabs">
        <button
          className={`tab-btn ${view === 'patient' ? 'tab-btn-active' : ''}`}
          onClick={() => setView('patient')}
        >
          Patient view
        </button>
        <button
          className={`tab-btn ${view === 'staff' ? 'tab-btn-active' : ''}`}
          onClick={() => setView('staff')}
        >
          Staff console
        </button>
      </div>
    </header>
  );
}

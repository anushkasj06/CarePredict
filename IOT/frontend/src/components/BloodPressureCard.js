import React from 'react';
import { FaHeartbeat, FaDroplet } from 'react-icons/fa';
import './BloodPressureCard.css';

const BloodPressureCard = ({ systolic, diastolic, status }) => {
  return (
    <div className="blood-pressure-card">
      <div className="bp-header">
        <FaHeartbeat className="bp-icon" />
        <h3>Blood Pressure</h3>
      </div>
      <div className="bp-values">
        <div className="bp-value">
          <span className="bp-number">{systolic}</span>
          <span className="bp-label">Systolic</span>
        </div>
        <div className="bp-divider">/</div>
        <div className="bp-value">
          <span className="bp-number">{diastolic}</span>
          <span className="bp-label">Diastolic</span>
        </div>
        <div className="bp-unit">mmHg</div>
      </div>
      {status && (
        <p className="bp-status">Status: <strong>{status}</strong></p>
      )}
    </div>
  );
};

export default BloodPressureCard;

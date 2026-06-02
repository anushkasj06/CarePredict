import React from 'react';
import {
  FaHeartbeat,
  FaFootprint,
  FaWind,
  FaTint,
  FaThermometerHalf,
  FaFire
} from 'react-icons/fa';
import './HealthCard.css';

const HealthCard = ({ icon: Icon, title, value, unit, status, color }) => {
  return (
    <div className={`health-card health-card-${color}`}>
      <div className="card-icon">
        <Icon />
      </div>
      <div className="card-content">
        <h3 className="card-title">{title}</h3>
        <div className="card-value">
          <span className="value">{value}</span>
          <span className="unit">{unit}</span>
        </div>
        {status && <p className="card-status">{status}</p>}
      </div>
    </div>
  );
};

export default HealthCard;

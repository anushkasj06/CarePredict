import React from 'react';
import './StepsProgressCard.css';
import { FaShoePrints } from 'react-icons/fa';

const StepsProgressCard = ({ steps, goal = 10000 }) => {
  const progress = (steps / goal) * 100;
  const isGoalReached = steps >= goal;

  return (
    <div className="steps-progress-card">
      <div className="progress-header">
        <FaShoePrints className="progress-icon" />
        <h3>Daily Steps</h3>
      </div>
      
      <div className="progress-container">
        <div className="progress-bar-outer">
          <div
            className={`progress-bar-inner ${isGoalReached ? 'completed' : ''}`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      </div>

      <div className="progress-stats">
        <div className="stat-item">
          <span className="stat-label">Steps</span>
          <span className="stat-value">{steps.toLocaleString()}</span>
        </div>
        <div className="stat-divider"></div>
        <div className="stat-item">
          <span className="stat-label">Goal</span>
          <span className="stat-value">{goal.toLocaleString()}</span>
        </div>
        <div className="stat-divider"></div>
        <div className="stat-item">
          <span className="stat-label">Progress</span>
          <span className="stat-value">{Math.round(progress)}%</span>
        </div>
      </div>

      {isGoalReached && (
        <div className="goal-message">
          🎉 Goal Reached! Keep it up!
        </div>
      )}
    </div>
  );
};

export default StepsProgressCard;

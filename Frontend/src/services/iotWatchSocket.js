/**
 * Polling for IoT Watch backend (unified Backend on port 4000).
 * Refreshes health data every POLL_INTERVAL_MS and calls onHealthUpdate.
 */
import { getHealthData, getHealthSummary } from './iotWatchApi';

// Poll every second to keep "Live" watch data highly responsive
const POLL_INTERVAL_MS = 1000;
let pollTimer = null;

export const startPolling = (onHealthUpdate, onConnect, onDisconnect) => {
  if (pollTimer) return;
  if (onConnect) onConnect();

  const poll = async () => {
    try {
      const [data, summary] = await Promise.all([getHealthData(), getHealthSummary()]);
      if (onHealthUpdate) onHealthUpdate(data, summary);
    } catch {
      if (onDisconnect) onDisconnect();
    }
  };

  poll();
  pollTimer = setInterval(poll, POLL_INTERVAL_MS);
};

export const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
};

// Legacy names so WatchLiveDashboardCard doesn't need big changes
export const initializeSocket = (onHealthUpdate, onConnect, onDisconnect) => {
  startPolling(
    (data, summary) => onHealthUpdate(data),
    onConnect,
    onDisconnect
  );
  return { on: () => {} };
};

export const getSocket = () => pollTimer;

export const closeSocket = stopPolling;

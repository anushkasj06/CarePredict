import { useEffect, useState } from 'react';
import { Motion } from '@capacitor/motion';
import { Geolocation } from '@capacitor/geolocation';
import { Device } from '@capacitor/device';

// Hook to collect basic mobile sensor data via Capacitor
export function useMobileSensors() {
  const [motionData, setMotionData] = useState(null);
  const [position, setPosition] = useState(null);
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let motionListener;

    async function setup() {
      try {
        const info = await Device.getInfo();
        setDeviceInfo(info);

        // Request location permission and get initial position (skip on web — Capacitor native only)
        if (info.platform !== 'web') {
          try {
            await Geolocation.requestPermissions();
            const currentPosition = await Geolocation.getCurrentPosition();
            setPosition(currentPosition);
          } catch (geoErr) {
            // Geolocation may be denied; keep the rest working
            console.warn('Geolocation error', geoErr);
          }
        }

        // Listen to accelerometer / motion data
        motionListener = await Motion.addListener('accel', (event) => {
          setMotionData(event);
        });
      } catch (err) {
        setError(err);
      }
    }

    setup();

    return () => {
      if (motionListener) {
        motionListener.remove();
      }
    };
  }, []);

  return {
    motionData,
    position,
    deviceInfo,
    error,
  };
}

// Optional helper to convert the hook data into a compact payload
export function buildSensorPayload({ motionData, position, deviceInfo }) {
  return {
    motion: motionData
      ? {
          x: motionData.acceleration?.x ?? null,
          y: motionData.acceleration?.y ?? null,
          z: motionData.acceleration?.z ?? null,
          timestamp: motionData.timestamp ?? Date.now(),
        }
      : null,
    position: position
      ? {
          latitude: position.coords?.latitude ?? null,
          longitude: position.coords?.longitude ?? null,
          accuracy: position.coords?.accuracy ?? null,
          altitude: position.coords?.altitude ?? null,
          speed: position.coords?.speed ?? null,
          timestamp: position.timestamp ?? Date.now(),
        }
      : null,
    deviceInfo: deviceInfo
      ? {
          platform: deviceInfo.platform,
          operatingSystem: deviceInfo.operatingSystem,
          osVersion: deviceInfo.osVersion,
          model: deviceInfo.model,
          manufacturer: deviceInfo.manufacturer,
          isVirtual: deviceInfo.isVirtual,
        }
      : null,
  };
}

import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { LatLng } from '@/types';

type Status = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';

/** Requests location permission once on mount, then returns the current
 *  coordinates. On web this falls back to the browser Geolocation API to
 *  avoid pulling in expo-location's DOM shim in Metro's web target. */
export function useLocation() {
  const [status, setStatus] = useState<Status>('idle');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Resolves with the position it found, or null. Use the return value
   *  rather than `coords` straight after awaiting: `coords` in that
   *  closure is still the one from before the request. */
  const request = useCallback(async (): Promise<LatLng | null> => {
    setStatus('requesting');
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          setStatus('unavailable');
          return null;
        }
        return await new Promise<LatLng | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const here = {
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
              };
              setCoords(here);
              setStatus('granted');
              resolve(here);
            },
            (err) => {
              setError(err.message);
              setStatus('denied');
              resolve(null);
            },
            { enableHighAccuracy: false, timeout: 8000 },
          );
        });
      }

      const { status: permission } = await Location.requestForegroundPermissionsAsync();
      if (permission !== 'granted') {
        setStatus('denied');
        return null;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const here = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setCoords(here);
      setStatus('granted');
      return here;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
      setStatus('unavailable');
      return null;
    }
  }, []);

  useEffect(() => {
    void request();
  }, [request]);

  return { status, coords, error, request };
}

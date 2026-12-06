import { createContext, useContext, useState, type ReactNode } from 'react';
import axios from 'axios';
import type { ParkSelection, TripDay } from '../types';

export interface TripsContextValue {
  getTrip: (tripId: string) => Promise<TripDay[]>;
  createTrip: (parkSelections: ParkSelection[]) => Promise<string>;
  loading: boolean;
  error: string | null;
  tripsCache: Record<string, TripDay[]>;
  currentTripId: string | null;
  setCurrentTripId: (tripId: string | null) => void;
}

const TripsContext = createContext<TripsContextValue | null>(null);

export const useTrips = (): TripsContextValue => {
  const value = useContext(TripsContext);
  if (!value) throw new Error('useTrips must be used within a TripsProvider');
  return value;
};

const TripsProvider = ({ children }: { children: ReactNode }) => {
  const [tripsCache, setTripsCache] = useState<Record<string, TripDay[]>>({}); // Cache trips by ID
  const [currentTripId, setCurrentTripId] = useState<string | null>(null); // Track current trip ID
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get trip by ID (from cache or API)
  const getTrip = async (tripId: string) => {
    // Return from cache if available
    if (tripsCache[tripId]) {
      return tripsCache[tripId];
    }

    // Otherwise fetch from API
    setLoading(true);
    setError(null);

    try {
      const response = await axios.get(`/api/trips/${tripId}`);
      const tripData = response.data.data.tripDetails;

      // Update cache
      setTripsCache((prev) => ({
        ...prev,
        [tripId]: tripData,
      }));

      return tripData;
    } catch (err) {
      setError(`Failed to load trip: ${(err as Error).message}`);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Create a new trip
  const createTrip = async (parkSelections: ParkSelection[]) => {
    setLoading(true);
    setError(null);

    try {
      const response = await axios.post('/api/trips', { parkSelections });
      const newTripId = response.data.data.tripId;

      // Set as current trip
      setCurrentTripId(newTripId);

      return newTripId;
    } catch (err) {
      setError(`Failed to create trip: ${(err as Error).message}`);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return (
    <TripsContext.Provider
      value={{
        getTrip,
        createTrip,
        loading,
        error,
        tripsCache,
        currentTripId,
        setCurrentTripId,
      }}
    >
      {children}
    </TripsContext.Provider>
  );
};

export default TripsProvider;

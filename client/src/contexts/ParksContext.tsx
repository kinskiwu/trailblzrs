import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from 'react';
import axios from 'axios';
import type { Park, ParkSelection } from '../types';

export type SortBy = 'name' | 'activities';

export interface ParksContextValue {
  parks: Park[];
  currentPage: number;
  fetchParks: (page?: number, state?: string | null) => Promise<void>;
  parksLoading: boolean;
  parksError: string | null;
  parkSelections: ParkSelection[];
  addParkSelection: (parkId: string, visitDate: string) => void;
  removeParkSelection: (parkId: string) => void;
  visitDate: string | null;
  setVisitDate: (visitDate: string | null) => void;
  selectedState: string | null;
  setSelectedState: (state: string | null) => void;
  sortBy: SortBy;
  setSortBy: (sortBy: SortBy) => void;
}

/**
 * Context for managing parks data and user selections.
 */
export const ParksContext = createContext<ParksContextValue | null>(null);

/**
 * Hook to access parks data and actions.
 * @returns {object} Parks context value.
 */
export const useParks = (): ParksContextValue => {
  const value = useContext(ParksContext);
  if (!value) throw new Error('useParks must be used within a ParksProvider');
  return value;
};

/**
 * Provides parks data and pagination.
 * @param {object} props
 * @param {React.ReactNode} props.children - Wrapped components.
 * @returns {JSX.Element} Context provider.
 */
const ParksProvider = ({ children }: { children: ReactNode }) => {
  const [parks, setParks] = useState<Park[]>([]);
  const [parksLoading, setParksLoading] = useState(true);
  const [parksError, setParksError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [parkSelections, setParkSelections] = useState<ParkSelection[]>([]);
  const [visitDate, setVisitDate] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortBy>('name');

  /**
   * Fetches a list of parks from the API.
   * @param {number} [page=1] - The page number to fetch.
   */
  const fetchParks = async (page = 1, state = selectedState) => {
    setParksLoading(true);
    setParksError(null);

    try {
      let params = `page=${page}`;
      if (state) {
        params += `&state=${state}`;
      }
      const response = await axios.get(`/api/parks?${params}`);
      setParks(response.data.data.parks);
      setCurrentPage(page); // To reflect latest request
    } catch (err) {
      console.error('Error fetching parks:', (err as Error).message);
      setParksError('Failed to load parks. Please try again.');
    } finally {
      setParksLoading(false);
    }
  };

  useEffect(() => {
    fetchParks(currentPage);
  }, [currentPage, selectedState]); // Re-fetch when page or state changes

  // Sort parks based on sortBy
  const sortedParks = [...parks].sort((a, b) => {
    if (sortBy === 'name') {
      return (a.name ?? '').localeCompare(b.name ?? '');
    } else if (sortBy === 'activities') {
      // Sort by number of activities, desc
      const aActivities = a.activities?.length || 0;
      const bActivities = b.activities?.length || 0;
      return bActivities - aActivities;
    }
    return 0;
  });

  const addParkSelection = (parkId: string, visitDate: string) => {
    setParkSelections((prev) => {
      if (prev.some((p) => p.parkId === parkId)) return prev;
      return [...prev, { parkId, visitDate }];
    });
  };

  const removeParkSelection = (parkId: string) => {
    setParkSelections((prev) => prev.filter((p) => p.parkId !== parkId));
  };

  return (
    <ParksContext.Provider
      value={{
        parks: sortedParks,
        currentPage,
        fetchParks,
        parksLoading,
        parksError,
        parkSelections,
        addParkSelection,
        removeParkSelection,
        visitDate,
        setVisitDate,
        selectedState,
        setSelectedState,
        sortBy,
        setSortBy,
      }}
    >
      {children}
    </ParksContext.Provider>
  );
};

export default ParksProvider;

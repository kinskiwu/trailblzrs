import { useParksPages } from '../queries/parks';
import { useParksFilters } from './useParksFilters';

export const useCurrentParks = () => {
  const { filters, sortBy, isSearchSettled } = useParksFilters();
  return useParksPages(
    { ...filters, sort: sortBy },
    { enabled: isSearchSettled },
  );
};

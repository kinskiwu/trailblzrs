import { useParksPages } from '../queries/parks';
import { useExploreSort } from './useExploreSort';
import { useParksFilters } from './useParksFilters';

export const useCurrentParks = () => {
  const { filters, isSearchSettled } = useParksFilters();
  const { sort, near } = useExploreSort();
  return useParksPages(
    { ...filters, sort, near },
    { enabled: isSearchSettled },
  );
};

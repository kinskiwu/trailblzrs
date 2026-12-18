import { useParksPage } from '../queries/parks';
import { useParksFilters } from './useParksFilters';

export const useCurrentParksPage = () => {
  const { page, filters, sortBy, isSearchSettled } = useParksFilters();
  return useParksPage(
    { ...filters, page, sort: sortBy },
    { enabled: isSearchSettled },
  );
};

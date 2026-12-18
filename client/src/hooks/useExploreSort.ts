import { useRef } from 'react';
import type { SortBy } from '../api/ParksApi';
import { useNearMe } from '../contexts/NearMeContext';
import { useParksFilters } from './useParksFilters';

/**
 * The sort the list uses. A `sort=nearest` link without a location in memory lists by name,
 * because the browser is asked only when the visitor picks the sort.
 */
export const useExploreSort = () => {
  const { sortBy, setSortBy } = useParksFilters();
  const { near, locate, dismiss } = useNearMe();
  const latestChoice = useRef(0);

  const choose = async (choice: SortBy) => {
    const thisChoice = ++latestChoice.current;
    if (choice !== 'nearest') {
      dismiss();
      return setSortBy(choice);
    }
    const fix = near ?? (await locate());
    if (fix && thisChoice === latestChoice.current) setSortBy('nearest');
  };

  return {
    sort: sortBy === 'nearest' && !near ? 'name' : sortBy,
    near: sortBy === 'nearest' ? (near ?? undefined) : undefined,
    choose,
  };
};

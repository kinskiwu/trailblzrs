import { useSearchParams } from 'react-router';
import type { ParksView } from '../components/ParksViewToggle';
import { mergeSearchParams } from '../lib/mergeSearchParams';

export const useExploreView = () => {
  const [params, setParams] = useSearchParams();
  const view: ParksView = params.get('view') === 'map' ? 'map' : 'list';
  const parkId = params.get('park') ?? undefined;

  const update = (
    changes: Record<string, string | null>,
    options?: { replace: boolean },
  ) => setParams((previous) => mergeSearchParams(previous, changes), options);

  return {
    view,
    parkId,
    showView: (next: ParksView) =>
      update({ view: next === 'map' ? 'map' : null, park: null }),
    openPark: (id: string) => update({ park: id }, { replace: !!parkId }),
    closePark: () => update({ park: null }, { replace: true }),
  };
};

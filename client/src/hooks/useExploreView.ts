import { useSearchParams } from 'react-router';
import { mergeSearchParams } from '../lib/mergeSearchParams';

export type ParksView = 'list' | 'map';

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
    showView: (next: ParksView) => {
      if (next === view && !parkId) return;
      update({ view: next === 'map' ? 'map' : null, park: null });
    },
    openPark: (id: string) => update({ park: id }, { replace: !!parkId }),
    closePark: () => update({ park: null }, { replace: true }),
  };
};

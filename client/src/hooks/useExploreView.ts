import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { mergeSearchParams } from '../lib/mergeSearchParams';

export type ParksView = 'list' | 'map';

type OpenedParam = 'park' | 'details';

// The history entry a push creates records its param, so closing it can go back one step instead of stacking another entry.
const wasOpenedHere = (state: unknown, param: OpenedParam) =>
  (state as { opened?: OpenedParam } | null)?.opened === param;

export const useExploreView = () => {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const view: ParksView = params.get('view') === 'map' ? 'map' : 'list';
  const parkId = params.get('park') ?? undefined;
  const detailsOpen = params.has('details');

  const update = (
    changes: Record<string, string | null>,
    options?: { replace: boolean; state?: unknown },
  ) => setParams((previous) => mergeSearchParams(previous, changes), options);

  const close = (param: OpenedParam, changes: Record<string, null>) =>
    wasOpenedHere(state, param)
      ? void navigate(-1)
      : update(changes, { replace: true });

  return {
    view,
    parkId,
    detailsOpen,
    showView: (next: ParksView) => {
      if (next === view && !parkId) return;
      update({
        view: next === 'map' ? 'map' : null,
        park: null,
        details: null,
      });
    },
    openPark: (id: string) =>
      update(
        { park: id, details: null },
        parkId
          ? { replace: true, state }
          : { replace: false, state: { opened: 'park' } },
      ),
    closePark: () => close('park', { park: null, details: null }),
    openDetails: () =>
      update(
        { details: '1' },
        { replace: false, state: { opened: 'details' } },
      ),
    closeDetails: () => close('details', { details: null }),
  };
};

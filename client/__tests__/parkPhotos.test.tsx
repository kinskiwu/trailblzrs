import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import ItineraryTimeline from '../src/components/ItineraryTimeline';
import ParkDetail from '../src/components/ParkDetail';
import ParksList from '../src/components/ParksList';
import PickedParksSheet from '../src/components/PickedParksSheet';
import TripTray from '../src/components/TripTray';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const NPS_PHOTO = 'https://www.nps.gov/common/uploads/a.jpg';
const OTHER_PHOTO = 'https://example.org/b.jpg';
const FEATURED_SIZES =
  '(min-width: 1200px) 1160px, (max-width: 767px) 333px, calc(100vw - 40px)';
const SHELF_SIZES =
  '(min-width: 1024px) calc((min(100vw, 1200px) - 80px) / 3), 100px';

const parkWith = (parkId: string, image: string): Park => ({
  parkId,
  name: `Park ${parkId}`,
  image,
  imageAlt: `${parkId} photo`,
  activities: [],
  topics: [],
});

const renderWithApis = (
  ui: ReactNode,
  parks: Park[],
  pickedParkIds: string[] = [],
) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          parks: {
            getParks: jest.fn().mockResolvedValue({ parks, pageCount: 1 }),
          },
        })}
      >
        <TripDraftProvider
          initialSelections={pickedParkIds.map((parkId) => ({
            parkId,
            visitDate: '2026-12-20',
          }))}
          initialVisitDate={null}
        >
          <MemoryRouter>{ui}</MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const views = {
  'parks list featured card': async (image) => {
    renderWithApis(<ParksList onNeedVisitDate={jest.fn()} />, [
      parkWith('featured', image),
    ]);
    return screen.findByAltText('featured photo');
  },
  'parks list card': async (image) => {
    renderWithApis(<ParksList onNeedVisitDate={jest.fn()} />, [
      parkWith('featured', image),
      parkWith('more', image),
    ]);
    return screen.findByAltText('more photo');
  },
  'park detail': async (image) => {
    renderWithApis(
      <ParkDetail
        park={parkWith('detail', image)}
        selected={false}
        onToggle={jest.fn()}
        onClose={jest.fn()}
      />,
      [],
    );
    return screen.getByAltText('detail photo');
  },
  'itinerary thumbnail': async (image) => {
    const park = parkWith('stop', image);
    renderWithApis(
      <ItineraryTimeline
        tripDetails={[
          {
            date: '2026-01-05',
            parkDetails: [
              {
                parkId: park.parkId,
                parkName: 'Stop Park',
                state: 'UT',
                npsLink: '',
                directions: '',
              },
            ],
            forecastDetails: [],
          },
        ]}
        parks={new Map([[park.parkId, park]])}
        today='2026-12-12'
      />,
      [],
    );
    return within(screen.getByRole('article', { name: 'Stop Park' })).getByRole(
      'presentation',
    );
  },
  'trip tray face': async (image) => {
    const park = parkWith('tray', image);
    renderWithApis(
      <TripTray
        selected={[{ parkId: park.parkId, visitDate: '2026-12-20' }]}
        parks={[park]}
        visitDate='2026-12-20'
        onChangeDate={jest.fn()}
        onPlan={jest.fn()}
        onSave={jest.fn()}
        saveLabel='Create trip'
        isSaving={false}
      />,
      [],
      [park.parkId],
    );
    return screen.getByAltText('Park tray');
  },
  'picked parks row': async (image) => {
    const park = parkWith('picked', image);
    renderWithApis(
      <PickedParksSheet
        parks={[park]}
        onClose={jest.fn()}
      />,
      [],
      [park.parkId],
    );
    return within(screen.getByRole('listitem')).getByRole('presentation');
  },
} satisfies Record<string, (image: string) => Promise<HTMLElement>>;

describe('park photos', () => {
  test.each<[keyof typeof views, string, string]>([
    ['parks list featured card', NPS_PHOTO, `${NPS_PHOTO}?width=1000`],
    ['parks list card', NPS_PHOTO, `${NPS_PHOTO}?width=480`],
    ['park detail', NPS_PHOTO, `${NPS_PHOTO}?width=1000`],
    ['itinerary thumbnail', NPS_PHOTO, `${NPS_PHOTO}?width=216`],
    ['trip tray face', NPS_PHOTO, `${NPS_PHOTO}?width=96`],
    ['picked parks row', NPS_PHOTO, `${NPS_PHOTO}?width=96`],
    ['parks list featured card', OTHER_PHOTO, OTHER_PHOTO],
    ['parks list card', OTHER_PHOTO, OTHER_PHOTO],
    ['park detail', OTHER_PHOTO, OTHER_PHOTO],
    ['itinerary thumbnail', OTHER_PHOTO, OTHER_PHOTO],
    ['trip tray face', OTHER_PHOTO, OTHER_PHOTO],
    ['picked parks row', OTHER_PHOTO, OTHER_PHOTO],
  ])('the %s with photo %s loads %s', async (view, image, expected) => {
    const photo = await views[view](image);

    expect(photo).toHaveAttribute('src', expected);
  });

  test.each<[keyof typeof views, string, string | null, string]>([
    [
      'parks list featured card',
      NPS_PHOTO,
      `${NPS_PHOTO}?width=1000 1000w, ${NPS_PHOTO}?width=1600 1600w, ${NPS_PHOTO}?width=2400 2400w`,
      FEATURED_SIZES,
    ],
    [
      'parks list card',
      NPS_PHOTO,
      `${NPS_PHOTO}?width=320 320w, ${NPS_PHOTO}?width=480 480w, ${NPS_PHOTO}?width=800 800w`,
      SHELF_SIZES,
    ],
    ['parks list featured card', OTHER_PHOTO, null, FEATURED_SIZES],
    ['parks list card', OTHER_PHOTO, null, SHELF_SIZES],
  ])(
    'the %s with photo %s offers srcset %s',
    async (view, image, srcSet, sizes) => {
      const photo = await views[view](image);

      if (srcSet) {
        expect(photo).toHaveAttribute('srcset', srcSet);
        expect(photo).toHaveAttribute('sizes', sizes);
      } else {
        expect(photo).not.toHaveAttribute('srcset');
      }
    },
  );

  test('only the featured card loads eagerly with high priority', async () => {
    const shelf = await views['parks list card'](NPS_PHOTO);
    const featured = screen.getByAltText('featured photo');

    expect(featured).toHaveAttribute('loading', 'eager');
    expect(featured).toHaveAttribute('fetchpriority', 'high');
    expect(shelf).toHaveAttribute('loading', 'lazy');
    expect(shelf).not.toHaveAttribute('fetchpriority');
  });
});

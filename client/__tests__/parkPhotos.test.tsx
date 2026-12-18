import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import ItineraryTimeline from '../src/components/ItineraryTimeline';
import ParkDetail from '../src/components/ParkDetail';
import ParksList from '../src/components/ParksList';
import PickedParksSheet from '../src/components/PickedParksSheet';
import { NearMeProvider } from '../src/contexts/NearMeContext';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const NPS_PHOTO = 'https://www.nps.gov/common/uploads/a.jpg';
const OTHER_PHOTO = 'https://example.org/b.jpg';
const ROW_SIZES = '(min-width: 1024px) 380px, (min-width: 768px) 50vw, 100vw';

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
        <TripDraftProvider initialPicks={pickedParkIds}>
          <NearMeProvider>
            <MemoryRouter>{ui}</MemoryRouter>
          </NearMeProvider>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const views = {
  'parks list row': async (image) => {
    renderWithApis(<ParksList />, [parkWith('first', image)]);
    return screen.findByAltText('first photo');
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
        dayIndex={0}
        onOpenPark={jest.fn()}
      />,
      [],
    );
    return within(screen.getByRole('article', { name: 'Stop Park' })).getByRole(
      'presentation',
    );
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
    ['parks list row', NPS_PHOTO, `${NPS_PHOTO}?width=480`],
    ['park detail', NPS_PHOTO, `${NPS_PHOTO}?width=1000`],
    ['itinerary thumbnail', NPS_PHOTO, `${NPS_PHOTO}?width=216`],
    ['picked parks row', NPS_PHOTO, `${NPS_PHOTO}?width=96`],
    ['parks list row', OTHER_PHOTO, OTHER_PHOTO],
    ['park detail', OTHER_PHOTO, OTHER_PHOTO],
    ['itinerary thumbnail', OTHER_PHOTO, OTHER_PHOTO],
    ['picked parks row', OTHER_PHOTO, OTHER_PHOTO],
  ])('the %s with photo %s loads %s', async (view, image, expected) => {
    const photo = await views[view](image);

    expect(photo).toHaveAttribute('src', expected);
  });

  test.each<[string, string | null]>([
    [NPS_PHOTO, `${NPS_PHOTO}?width=480 480w, ${NPS_PHOTO}?width=720 720w`],
    [OTHER_PHOTO, null],
  ])(
    'the parks list row with photo %s offers srcset %s',
    async (image, srcSet) => {
      const photo = await views['parks list row'](image);

      if (srcSet) {
        expect(photo).toHaveAttribute('srcset', srcSet);
        expect(photo).toHaveAttribute('sizes', ROW_SIZES);
      } else {
        expect(photo).not.toHaveAttribute('srcset');
      }
    },
  );

  test('parks list rows load lazily', async () => {
    const photo = await views['parks list row'](NPS_PHOTO);

    expect(photo).toHaveAttribute('loading', 'lazy');
    expect(photo).not.toHaveAttribute('fetchpriority');
  });
});

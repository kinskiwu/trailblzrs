import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import ItineraryTimeline from '../src/components/ItineraryTimeline';
import ParkDetail from '../src/components/ParkDetail';
import ParksList from '../src/components/ParksList';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';
import { unusedApis } from './support/unusedApis';

const NPS_PHOTO = 'https://www.nps.gov/common/uploads/a.jpg';
const OTHER_PHOTO = 'https://example.org/b.jpg';

const parkWith = (parkId: string, image: string): Park => ({
  parkId,
  name: `Park ${parkId}`,
  image,
  imageAlt: `${parkId} photo`,
  activities: [],
  historicalRelevance: [],
});

const renderWithApis = (ui: ReactNode, parks: Park[]) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ApiProvider
        apis={{
          ...unusedApis,
          parks: {
            getParks: jest.fn().mockResolvedValue({ parks, pageCount: 1 }),
            getParksByIds: jest.fn(),
            getPins: jest.fn(),
            getAlerts: jest.fn().mockResolvedValue([]),
          },
          trips: {
            getTrip: jest.fn(),
            listTrips: jest.fn(),
            createTrip: jest.fn(),
            updateTrip: jest.fn(),
            getTripRoute: jest.fn(),
          },
        }}
      >
        <TripDraftProvider
          initialSelections={[]}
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
} satisfies Record<string, (image: string) => Promise<HTMLElement>>;

describe('park photos', () => {
  test.each<[keyof typeof views, string, string]>([
    ['parks list featured card', NPS_PHOTO, `${NPS_PHOTO}?width=1000`],
    ['parks list card', NPS_PHOTO, `${NPS_PHOTO}?width=1000`],
    ['park detail', NPS_PHOTO, `${NPS_PHOTO}?width=1000`],
    ['itinerary thumbnail', NPS_PHOTO, `${NPS_PHOTO}?width=216`],
    ['parks list featured card', OTHER_PHOTO, OTHER_PHOTO],
    ['parks list card', OTHER_PHOTO, OTHER_PHOTO],
    ['park detail', OTHER_PHOTO, OTHER_PHOTO],
    ['itinerary thumbnail', OTHER_PHOTO, OTHER_PHOTO],
  ])('the %s with photo %s loads %s', async (view, image, expected) => {
    const photo = await views[view](image);

    expect(photo).toHaveAttribute('src', expected);
  });
});

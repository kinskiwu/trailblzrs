import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import GoogleMapsProvider from '../src/components/GoogleMapsProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import Explore from '../src/pages/Explore';
import Plan from '../src/pages/Plan';
import type { Park, ParkPin } from '../src/types';
import { freezeClockAt } from './support/freezeClockAt';
import { newQueryClient, stubApis } from './support/stubApis';

jest.mock('../src/lib/sessionToken', () => ({
  newSessionToken: jest.fn(() => 't1'),
}));

jest.mock('../src/components/TripMap', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@vis.gl/react-google-maps', () => {
  const { createElement, useEffect } = jest.requireActual('react');
  const ZOOMED_IN = 12;
  const Map = ({
    children,
    onCameraChanged,
  }: {
    children: unknown;
    onCameraChanged: (event: { detail: { zoom: number } }) => void;
  }) => {
    useEffect(() => {
      onCameraChanged({ detail: { zoom: ZOOMED_IN } });
    }, [onCameraChanged]);
    return createElement('div', null, children);
  };
  return {
    __esModule: true,
    APILoadingStatus: { FAILED: 'FAILED' },
    useApiLoadingStatus: () => 'LOADED',
    APIProvider: ({ children }: { children: unknown }) =>
      createElement('div', null, children),
    Map,
    AdvancedMarker: ({
      children,
      title,
      onClick,
    }: {
      children: unknown;
      title?: string;
      onClick?: () => void;
    }) =>
      createElement(
        'div',
        onClick && { role: 'button', 'aria-label': title, onClick },
        children,
      ),
    useMap: () => ({
      fitBounds: jest.fn(),
      moveCamera: jest.fn(),
      getDiv: () => ({ clientHeight: 800 }),
      getZoom: jest.fn(),
      setZoom: jest.fn(),
    }),
  };
});

const PINS: ParkPin[] = [
  { parkId: 'yose', name: 'Yosemite', lat: 37.8, lon: -119.5 },
  { parkId: 'zion', name: 'Zion', lat: 37.3, lon: -113 },
];

const park = (parkId: string, name: string): Park => ({
  parkId,
  name,
  state: 'CA',
  description: `About ${name}`,
  activities: [],
  topics: [],
});
const RECORDS = [park('yose', 'Yosemite'), park('zion', 'Zion')];

type RenderOptions = Partial<Apis['parks']> & {
  initialVisitDate?: string | null;
  createTrip?: Apis['trips']['createTrip'];
  addFavorite?: Apis['favorites']['add'];
  path?: string;
};

const LocationProbe = () => {
  const navigate = useNavigate();
  return (
    <>
      <output data-testid='search'>{useLocation().search}</output>
      <button onClick={() => navigate(-1)}>back</button>
    </>
  );
};

const renderMap = ({
  initialVisitDate = null,
  createTrip,
  addFavorite,
  path = '/?view=map&q=yose',
  ...parks
}: RenderOptions = {}) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          parks: {
            getPins: jest.fn().mockResolvedValue(PINS),
            getParksByIds: jest.fn((ids: string[]) =>
              Promise.resolve(
                RECORDS.filter(({ parkId }) => ids.includes(parkId)),
              ),
            ),
            ...parks,
          },
          trips: createTrip ? { createTrip } : {},
          favorites: addFavorite ? { add: addFavorite } : {},
        })}
      >
        <GoogleMapsProvider
          apiKey='test-key'
          mapId='map-1'
        >
          <TripDraftProvider initialVisitDate={initialVisitDate}>
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route
                  path='/'
                  element={<Explore />}
                />
                <Route
                  path='/plan'
                  element={<Plan />}
                />
              </Routes>
              <LocationProbe />
            </MemoryRouter>
          </TripDraftProvider>
        </GoogleMapsProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const press = (
  name: string | RegExp,
  scope: Pick<typeof screen, 'getByRole'> = screen,
) => fireEvent.click(scope.getByRole('button', { name }));
const openCard = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name }));
  return screen.getByRole('region', { name });
};
const dateSheet = () =>
  screen.getByRole('dialog', { name: 'When are you going?' });
const typeDate = (value: string) =>
  fireEvent.change(screen.getByLabelText('Visit date'), {
    target: { value },
  });

beforeEach(() => freezeClockAt(new Date(2026, 5, 13, 12)));
afterEach(() => jest.useRealTimers());

const addFavorite = jest.fn().mockResolvedValue(undefined);

describe('map card', () => {
  test('the open card lives in the URL: a link opens it, Close and a pin tap rewrite it', async () => {
    renderMap({ path: '/?view=map&q=yose&park=yose' });

    const card = await screen.findByRole('region', { name: 'Yosemite' });
    press('Close', within(card));
    expect(screen.getByTestId('search')).toHaveTextContent('?view=map&q=yose');
    expect(screen.getByTestId('search')).not.toHaveTextContent('park=');

    await openCard('Yosemite');
    expect(screen.getByTestId('search')).toHaveTextContent('park=yose');
  });

  test('Back closes the details sheet and leaves the card open', async () => {
    renderMap();

    await openCard('Yosemite');
    await screen.findByText('CA');
    press('Details');
    expect(
      screen.getByRole('dialog', { name: 'Yosemite' }),
    ).toBeInTheDocument();

    press('back');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Yosemite' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('park=yose');
  });

  test('details, add with no date, tray date change, and Plan share one visit date', async () => {
    const createTrip = jest.fn().mockResolvedValue('trip-1');
    renderMap({ createTrip });

    await openCard('Yosemite');
    await screen.findByText('CA');
    press('Details');
    const detail = screen.getByRole('dialog', { name: 'Yosemite' });
    expect(within(detail).getByText('About Yosemite')).toBeInTheDocument();
    press('Add to trip', within(detail));
    typeDate('2026-06-14');
    press('Done', within(dateSheet()));
    expect(await screen.findByText('1 park picked')).toBeInTheDocument();
    expect(screen.getByText(/Adding for Sun 14 Jun/)).toBeInTheDocument();

    press('Change');
    typeDate('2026-06-15');
    press('Done', within(dateSheet()));
    await openCard('Zion');
    press('Add Zion to trip');
    expect(await screen.findByText('2 parks picked')).toBeInTheDocument();

    press('Plan trip');
    expect(await screen.findByLabelText('Leave on')).toHaveValue('2026-06-15');
    press('Back');
    press('Create trip');
    await waitFor(() =>
      expect(createTrip).toHaveBeenCalledWith({
        parkSelections: [
          { parkId: 'yose', visitDate: '2026-06-14' },
          { parkId: 'zion', visitDate: '2026-06-15' },
        ],
      }),
    );
  });

  test.each([
    {
      name: 'an expired date opens the sheet, and Cancel adds nothing',
      options: { initialVisitDate: '2026-06-01' },
      run: async () => {
        await openCard('Yosemite');
        press('Add Yosemite to trip');
        press('Cancel', within(dateSheet()));
        expect(screen.queryByText(/parks? picked/)).not.toBeInTheDocument();
      },
    },
    {
      name: 'the heart saves the open park',
      options: { addFavorite },
      run: async () => {
        await openCard('Yosemite');
        press('Save Yosemite');
        await waitFor(() => expect(addFavorite).toHaveBeenCalledWith('yose'));
      },
    },
    {
      name: 'a failed record keeps the name and Details reads Try again',
      options: {
        getParksByIds: jest
          .fn()
          .mockRejectedValueOnce(new Error('offline'))
          .mockResolvedValue(RECORDS),
      },
      run: async () => {
        const card = await openCard('Yosemite');
        await screen.findByRole('button', { name: 'Try again' });
        expect(
          within(card).getByRole('heading', { name: 'Yosemite' }),
        ).toBeInTheDocument();
        press('Try again');
        fireEvent.click(await screen.findByRole('button', { name: 'Details' }));
        expect(
          screen.getByRole('dialog', { name: 'Yosemite' }),
        ).toBeInTheDocument();
      },
    },
  ])('$name', async ({ options, run }) => {
    renderMap(options);
    await act(async () => {});
    await run();
  });
});

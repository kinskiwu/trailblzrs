import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import Parks from '../src/pages/Parks';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import type { ParkSelection, TripRoute, VehicleSettings } from '../src/types';
import { mockParks } from '../__mocks__/mockParks';
import { unusedApis } from './support/unusedApis';
import type { Park } from '../src/types';

jest.mock('../src/components/ParksMap', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    default: ({
      parks,
      selectedIds,
      canAdd,
      onToggle,
    }: {
      parks: Park[];
      selectedIds: string[];
      canAdd: boolean;
      onToggle: (parkId: string) => void;
    }) =>
      createElement(
        'div',
        {
          'data-testid': 'parks-map',
          'data-parks': parks.map((park) => park.parkId).join(','),
          'data-selected': selectedIds.join(','),
          'data-can-add': String(canAdd),
        },
        parks.map((park) =>
          createElement(
            'button',
            { key: park.parkId, onClick: () => onToggle(park.parkId) },
            `toggle ${park.name}`,
          ),
        ),
      ),
  };
});

const VISIT_DATE = '2025-03-10';
const fiveSelections: ParkSelection[] = Array.from({ length: 5 }, (_, i) => ({
  parkId: `park-${i}`,
  visitDate: VISIT_DATE,
}));

const TripPage = () => {
  const { currentTripId, parkSelections } = useTripDraft();
  return (
    <div>
      trip {currentTripId} with {parkSelections.length} selections
    </div>
  );
};

const route: TripRoute = {
  start: { label: 'Denver, CO', lat: 39.74, lon: -104.99 },
  end: { label: 'Denver, CO', lat: 39.74, lon: -104.99 },
  roundTrip: true,
  maxDriveHours: 6,
  days: [],
  geometry: [],
};
const vehicle: VehicleSettings = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  fuelType: 'Regular Gasoline',
  passengers: 7,
  pricePerGallon: 3.64,
};

const SeedPlan = () => {
  const { applyPlan, setVehicle } = useTripDraft();
  return (
    <button
      onClick={() => {
        applyPlan(fiveSelections, route);
        setVehicle(vehicle);
      }}
    >
      seed plan
    </button>
  );
};

const renderParksPage = ({
  apis,
  initialSelections = [],
  initialVisitDate = VISIT_DATE,
  path = '/',
}: {
  apis: Partial<{
    getParks: Apis['parks']['getParks'];
    createTrip: Apis['trips']['createTrip'];
  }>;
  initialSelections?: ParkSelection[];
  initialVisitDate?: string | null;
  path?: string;
}) =>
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
            getParks: apis.getParks ?? jest.fn().mockResolvedValue(mockParks),
            getParksByIds: jest.fn(),
            getAlerts: jest.fn(),
          },
          trips: {
            getTrip: jest.fn(),
            listTrips: jest.fn(),
            createTrip: apis.createTrip ?? jest.fn(),
            updateTrip: jest.fn(),
          },
        }}
      >
        <TripDraftProvider
          initialSelections={initialSelections}
          initialVisitDate={initialVisitDate}
        >
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route
                path='/'
                element={<Parks />}
              />
              <Route
                path='/map'
                element={<Parks view='map' />}
              />
              <Route
                path='/plan'
                element={<div>plan page</div>}
              />
              <Route
                path='/trips/:tripId'
                element={<TripPage />}
              />
            </Routes>
            <SeedPlan />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('Parks Page Integration', () => {
  let originalConsoleError: typeof console.error;

  beforeAll(() => {
    originalConsoleError = console.error;
    console.error = jest.fn();
  });

  afterAll(() => {
    console.error = originalConsoleError;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => onlineManager.setOnline(true));

  test('renders parks and handles selection successfully', async () => {
    renderParksPage({ apis: {} });

    await screen.findByText(/Explore Parks/i);
    expect(screen.getByText('0 parks selected')).toBeInTheDocument();

    const addButtons = await screen.findAllByText(/Add to Itinerary/i);
    fireEvent.click(addButtons[0]);

    expect(screen.getByText('1 park selected')).toBeInTheDocument();
    expect(screen.getByText(/Remove from Itinerary/i)).toBeInTheDocument();
  });

  test('displays error when park data fails to load', async () => {
    const getParks = jest.fn().mockRejectedValue(new Error('Network Error'));
    renderParksPage({ apis: { getParks } });

    expect(await screen.findByText(/Failed to load parks/)).toBeInTheDocument();
    expect(screen.queryByText(/Add to Itinerary/i)).not.toBeInTheDocument();
  });

  test('creates trip, clears the draft and navigates when "Create Trip" is clicked', async () => {
    const createTrip = jest.fn().mockResolvedValue('new-trip-123');
    renderParksPage({
      apis: { createTrip },
      initialSelections: fiveSelections,
    });

    fireEvent.click(screen.getByText('Create Trip'));

    expect(
      await screen.findByText('trip new-trip-123 with 0 selections'),
    ).toBeInTheDocument();
    expect(createTrip).toHaveBeenCalledWith({
      parkSelections: fiveSelections,
    });
  });

  test('"Plan road trip" is enabled at one selected park and opens the planner', async () => {
    renderParksPage({
      apis: {},
      initialSelections: fiveSelections.slice(0, 1),
    });

    fireEvent.click(screen.getByText('Plan road trip'));

    expect(await screen.findByText('plan page')).toBeInTheDocument();
  });

  test('"Plan road trip" is disabled with no selected parks', () => {
    renderParksPage({ apis: {} });

    expect(screen.getByText('Plan road trip')).toBeDisabled();
  });

  test('creating a planned trip sends the route and vehicle', async () => {
    const createTrip = jest.fn().mockResolvedValue('new-trip-123');
    renderParksPage({ apis: { createTrip } });

    fireEvent.click(screen.getByText('seed plan'));
    fireEvent.click(await screen.findByText('Create Trip'));

    await screen.findByText('trip new-trip-123 with 0 selections');
    expect(createTrip).toHaveBeenCalledWith({
      parkSelections: fiveSelections,
      route,
      vehicle,
    });
  });

  test('shows error when creating trip fails', async () => {
    const createTrip = jest
      .fn()
      .mockRejectedValue(new Error('Failed to create trip'));
    renderParksPage({
      apis: { createTrip },
      initialSelections: fiveSelections,
    });

    fireEvent.click(screen.getByText('Create Trip'));

    expect(
      await screen.findByText('Failed to create trip. Please try again.'),
    ).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith(
      'Error saving trip:',
      'Failed to create trip',
    );
    expect(screen.getByText('5 parks selected')).toBeInTheDocument();
  });

  test('disables "Create Trip" button while the trip is saving', async () => {
    const createTrip = jest.fn().mockReturnValue(new Promise(() => {}));
    renderParksPage({
      apis: { createTrip },
      initialSelections: fiveSelections,
    });

    fireEvent.click(screen.getByText('Create Trip'));

    const savingButton = await waitFor(() =>
      screen.getByText('Packing your virtual backpack..'),
    );
    expect(savingButton).toBeDisabled();
    expect(savingButton).toHaveClass('loading');
  });

  test('shows the save error when the device is offline', async () => {
    onlineManager.setOnline(false);
    const createTrip = jest.fn().mockRejectedValue(new Error('Network Error'));
    renderParksPage({
      apis: { createTrip },
      initialSelections: fiveSelections,
    });

    fireEvent.click(screen.getByText('Create Trip'));

    expect(
      await screen.findByText('Failed to create trip. Please try again.'),
    ).toBeInTheDocument();
  });

  test('/map renders ParksMap with the current parks and selected ids, and List returns to /', async () => {
    renderParksPage({
      apis: {},
      path: '/map?state=OH',
      initialSelections: [
        { parkId: 'second', visitDate: VISIT_DATE },
        { parkId: 'first', visitDate: VISIT_DATE },
      ],
    });

    const map = await screen.findByTestId('parks-map');
    expect(map).toHaveAttribute('data-parks', mockParks[0].parkId);
    expect(map).toHaveAttribute('data-selected', 'second,first');
    expect(screen.queryByText(/Add to Itinerary/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'List' }));

    expect(await screen.findByText(/Add to Itinerary/i)).toBeInTheDocument();
    expect(screen.queryByTestId('parks-map')).not.toBeInTheDocument();
  });

  test('the map adds and removes parks through the trip draft', async () => {
    renderParksPage({ apis: {}, path: '/map' });
    const toggle = await screen.findByText(`toggle ${mockParks[0].name}`);

    fireEvent.click(toggle);
    expect(screen.getByText('1 park selected')).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByText('0 parks selected')).toBeInTheDocument();
  });

  test('the map cannot add parks until a visit date is set', async () => {
    renderParksPage({ apis: {}, path: '/map', initialVisitDate: null });

    expect(await screen.findByTestId('parks-map')).toHaveAttribute(
      'data-can-add',
      'false',
    );
  });
});

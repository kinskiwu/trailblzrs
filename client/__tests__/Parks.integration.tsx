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
import type { ParkSelection } from '../src/types';
import { mockParks } from '../__mocks__/mockParks';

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

const renderParksPage = ({
  apis,
  initialSelections = [],
}: {
  apis: Partial<{
    getParks: Apis['parks']['getParks'];
    createTrip: Apis['trips']['createTrip'];
  }>;
  initialSelections?: ParkSelection[];
}) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ApiProvider
        apis={{
          parks: {
            getParks: apis.getParks ?? jest.fn().mockResolvedValue(mockParks),
          },
          trips: {
            getTrip: jest.fn(),
            createTrip: apis.createTrip ?? jest.fn(),
          },
        }}
      >
        <TripDraftProvider
          initialSelections={initialSelections}
          initialVisitDate={VISIT_DATE}
        >
          <MemoryRouter>
            <Routes>
              <Route
                path='/'
                element={<Parks />}
              />
              <Route
                path='/trips/:tripId'
                element={<TripPage />}
              />
            </Routes>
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
    expect(screen.getByText('Selected Parks: 0/5')).toBeInTheDocument();

    const addButtons = await screen.findAllByText(/Add to Itinerary/i);
    fireEvent.click(addButtons[0]);

    expect(screen.getByText('Selected Parks: 1/5')).toBeInTheDocument();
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
      'Error creating trip:',
      'Failed to create trip',
    );
    expect(screen.getByText('Selected Parks: 5/5')).toBeInTheDocument();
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
});

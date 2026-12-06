import { act, render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import Parks from '../src/pages/Parks';
import Trips from '../src/pages/Trips';
import { ApiProvider, type Apis } from '../src/api/ApiProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import { mockParks } from '../__mocks__/mockParks';

const stubApis = (overrides: Partial<Apis['parks'] & Apis['trips']> = {}) => {
  const getParks = overrides.getParks ?? jest.fn().mockResolvedValue(mockParks);
  const apis: Apis = {
    parks: { getParks },
    trips: {
      getTrip: overrides.getTrip ?? jest.fn().mockResolvedValue([]),
      createTrip: overrides.createTrip ?? jest.fn().mockResolvedValue('trip-1'),
    },
  };
  return { apis, getParks: getParks as jest.Mock };
};

const newQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const renderAt = (route: string, apis: Apis, queryClient = newQueryClient()) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripDraftProvider>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route
                path='/'
                element={<Parks />}
              />
              <Route
                path='/trips/:tripId?'
                element={<Trips />}
              />
            </Routes>
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('client data layer', () => {
  test('changing page makes one parks request', async () => {
    const { apis, getParks } = stubApis();
    renderAt('/', apis);
    await screen.findByText('Page 1');

    fireEvent.click(screen.getByText('>'));
    await screen.findByText('Page 2');

    expect(getParks.mock.calls).toEqual([
      [{ page: 1, state: null }],
      [{ page: 2, state: null }],
    ]);
  });

  test('changing the state filter resets the page to 1', async () => {
    const { apis, getParks } = stubApis();
    renderAt('/?page=3', apis);
    await screen.findByText('Page 3');

    fireEvent.change(screen.getByDisplayValue('All States'), {
      target: { value: 'CA' },
    });
    await screen.findByText('Page 1');

    expect(getParks).toHaveBeenLastCalledWith({ page: 1, state: 'CA' });
    expect(getParks).toHaveBeenCalledTimes(2);
  });

  test('a failed trip load shows the error once and does not re-request', async () => {
    const getTrip = jest.fn().mockRejectedValue(new Error('Network Error'));
    const { apis } = stubApis({ getTrip });
    renderAt('/trips/abc', apis);

    expect(await screen.findAllByText(/Failed to load trip/)).toHaveLength(1);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(getTrip).toHaveBeenCalledTimes(1);
    expect(getTrip).toHaveBeenCalledWith('abc');
    expect(screen.getAllByText(/Failed to load trip/)).toHaveLength(1);
  });

  test('a failed background refetch keeps the trip on screen', async () => {
    const day = { date: '2025-03-10', parkDetails: [], forecastDetails: [] };
    const getTrip = jest
      .fn()
      .mockResolvedValueOnce([day])
      .mockRejectedValue(new Error('Network Error'));
    const { apis } = stubApis({ getTrip });
    const queryClient = newQueryClient();
    renderAt('/trips/abc', apis, queryClient);
    await screen.findByText('Your Itinerary');

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['trips'] });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(getTrip).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Your Itinerary')).toBeInTheDocument();
    expect(screen.queryByText(/Failed to load trip/)).not.toBeInTheDocument();
  });
});

import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import TripTray from '../src/components/TripTray';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';
import {
  newQueryClient,
  stubApis,
  type ApiOverrides,
} from './support/stubApis';

const PARKS: Park[] = [
  { parkId: 'arches', name: 'Arches', activities: [], topics: [] },
  { parkId: 'zion', name: 'Zion', activities: [], topics: [] },
  { parkId: 'bryce', name: 'Bryce Canyon', activities: [], topics: [] },
];

const TrayFromDraft = () => {
  const { pickedParkIds } = useTripDraft();
  return (
    <>
      <p data-testid='draft'>{pickedParkIds.join(',')}</p>
      <TripTray />
    </>
  );
};

const TripPage = () => {
  const { pathname, state } = useLocation();
  return <p data-testid='opened'>{`${pathname} ${JSON.stringify(state)}`}</p>;
};

const renderTray = (
  parkIds: string[],
  { url = '/', apis = {} }: { url?: string; apis?: ApiOverrides } = {},
) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          parks: { getParksByIds: jest.fn().mockResolvedValue(PARKS) },
          ...apis,
        })}
      >
        <TripDraftProvider initialPicks={parkIds}>
          <MemoryRouter initialEntries={[url]}>
            <Routes>
              <Route
                path='/'
                element={<TrayFromDraft />}
              />
              <Route
                path='/trips/:tripId/edit'
                element={<TripPage />}
              />
            </Routes>
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const openPicks = (count: number) => {
  const countButton = screen.getByRole('button', {
    name: `${count} parks picked`,
  });
  fireEvent.click(countButton);
  return countButton;
};

describe('TripTray row', () => {
  test('shows the picked names beside one Create trip button that saves the trip and opens its page', async () => {
    const createTrip = jest.fn().mockResolvedValue('trip-1');
    const { container } = renderTray(['zion', 'arches', 'bryce'], {
      apis: { trips: { createTrip } },
    });

    expect(container.querySelector('[data-trip-tray]')).toBeInTheDocument();
    const tray = within(screen.getByRole('region', { name: 'Your trip' }));
    expect(
      await tray.findByText('Zion, Arches, Bryce Canyon'),
    ).toBeInTheDocument();
    expect(tray.getAllByRole('button').map((b) => b.textContent)).toEqual([
      '3 parks picked',
      'Create trip',
    ]);

    fireEvent.click(tray.getByRole('button', { name: 'Create trip' }));

    expect(await screen.findByTestId('opened')).toHaveTextContent(
      '/trips/trip-1/edit',
    );
    expect(createTrip).toHaveBeenCalledTimes(1);
    expect(createTrip).toHaveBeenCalledWith({
      parkSelections: [
        { parkId: 'zion' },
        { parkId: 'arches' },
        { parkId: 'bryce' },
      ],
    });
  });

  test('a failed save keeps the picks, says so and lets the user try again', async () => {
    const createTrip = jest.fn().mockRejectedValue(new Error('offline'));
    renderTray(['zion'], { apis: { trips: { createTrip } } });

    fireEvent.click(screen.getByRole('button', { name: 'Create trip' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't create the trip. Try again.",
    );
    expect(screen.getByTestId('draft')).toHaveTextContent('zion');
    expect(screen.getByRole('button', { name: 'Create trip' })).toBeEnabled();
  });

  test('with addTo in the address the button hands the picks to that trip and makes no new trip', async () => {
    const createTrip = jest.fn();
    renderTray(['zion', 'arches'], {
      url: '/?addTo=trip-9',
      apis: { trips: { createTrip } },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Add to trip' }));

    expect(await screen.findByTestId('opened')).toHaveTextContent(
      '/trips/trip-9/edit {"addedParkIds":["zion","arches"]}',
    );
    expect(createTrip).not.toHaveBeenCalled();
  });

  test('shows nothing when no park is picked', () => {
    renderTray([]);

    expect(
      screen.queryByRole('region', { name: 'Your trip' }),
    ).not.toBeInTheDocument();
  });
});

describe('TripTray picks list', () => {
  test('the count opens the picks in order, and removing one updates the draft', async () => {
    renderTray(['zion', 'arches', 'bryce']);
    await screen.findByText('Zion, Arches, Bryce Canyon');

    openPicks(3);

    const list = within(screen.getByRole('dialog', { name: 'Your picks' }));
    expect(
      list.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['1ZionRemove', '2ArchesRemove', '3Bryce CanyonRemove']);

    fireEvent.click(list.getByRole('button', { name: 'Remove Zion' }));

    expect(screen.getByTestId('draft')).toHaveTextContent('arches,bryce');
    expect(
      list.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['1ArchesRemove', '2Bryce CanyonRemove']);
    expect(
      screen.getByRole('button', { name: '2 parks picked' }),
    ).toBeInTheDocument();
    expect(list.getByRole('button', { name: 'Remove Arches' })).toHaveFocus();
  });

  test.each([
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
    [
      'a tap outside',
      () =>
        fireEvent.click(document.body.querySelector('[aria-hidden="true"]')!),
    ],
  ])('%s closes the list and focus returns to the count', (_, close) => {
    renderTray(['zion', 'arches']);
    const countButton = openPicks(2);

    close();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(countButton).toHaveFocus();
  });

  test('removing the last pick, named by its id before its details load, closes the list with the tray', () => {
    renderTray(['yosemite'], {
      apis: { parks: { getParksByIds: jest.fn(() => new Promise(() => {})) } },
    });
    fireEvent.click(screen.getByRole('button', { name: '1 park picked' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remove yosemite' }));

    expect(screen.getByTestId('draft')).toBeEmptyDOMElement();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Your trip' }),
    ).not.toBeInTheDocument();
  });
});

import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import ParksList from '../src/components/ParksList';
import { NearMeProvider } from '../src/contexts/NearMeContext';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const park = (parkId: string): Park => ({
  parkId,
  name: `Park ${parkId}`,
  activities: [],
  topics: [],
});

const renderList = (pickedParkIds: string[]) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          parks: {
            getParks: jest.fn().mockResolvedValue({
              parks: [park('a'), park('b')],
              pageCount: 1,
            }),
          },
        })}
      >
        <TripDraftProvider initialPicks={pickedParkIds}>
          <NearMeProvider>
            <MemoryRouter>
              <ParksList />
            </MemoryRouter>
          </NearMeProvider>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('ParksList', () => {
  test('the add pill reads In trip for a picked park and Add to trip otherwise', async () => {
    renderList(['a']);

    const picked = await screen.findByRole('button', {
      name: 'In trip: Park a',
    });
    const unpicked = screen.getByRole('button', {
      name: 'Add to trip: Park b',
    });
    expect(picked).toHaveTextContent('In trip');
    expect(unpicked).toHaveTextContent('Add to trip');
  });

  test('each postcard keeps one open button, a heart and the add pill', async () => {
    renderList([]);

    const card = (await screen.findByText('Park b')).closest('li');
    expect(card).not.toBeNull();
    const buttons = within(card as HTMLElement).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Park b details',
      'Save Park b',
      'Add to trip: Park b',
    ]);
  });
});

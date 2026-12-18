import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import ParksList from '../src/components/ParksList';
import PickedTag from '../src/components/PickedTag';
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

describe('PickedTag', () => {
  test('shows the paw and the word Picked', () => {
    render(<PickedTag />);

    const tag = screen.getByText('Picked');
    expect(tag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  test('each picked row shows the tag, and an unpicked park none', async () => {
    render(
      <QueryClientProvider client={newQueryClient()}>
        <ApiProvider
          apis={stubApis({
            parks: {
              getParks: jest.fn().mockResolvedValue({
                parks: [park('a'), park('b'), park('c')],
                pageCount: 1,
              }),
            },
          })}
        >
          <TripDraftProvider initialPicks={['a', 'b']}>
            <NearMeProvider>
              <MemoryRouter>
                <ParksList />
              </MemoryRouter>
            </NearMeProvider>
          </TripDraftProvider>
        </ApiProvider>
      </QueryClientProvider>,
    );

    await screen.findByText('Park c');
    expect(screen.getAllByText('Picked')).toHaveLength(2);
  });
});

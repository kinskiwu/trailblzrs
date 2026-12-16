import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import ParksList from '../src/components/ParksList';
import PickedTag from '../src/components/PickedTag';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import { longVisitDate, shortVisitDate } from '../src/lib/visitDate';
import type { Park } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const park = (parkId: string): Park => ({
  parkId,
  name: `Park ${parkId}`,
  activities: [],
  topics: [],
});

describe('PickedTag', () => {
  test('shows the paw and the short date, and says the full date to screen readers', () => {
    render(<PickedTag visitDate='2027-06-14' />);

    const hidden = screen.getByText('Visiting June 14, 2027');
    const tag = hidden.parentElement as HTMLElement;
    expect(tag).toHaveTextContent('Jun 14');
    expect(tag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Jun 14')).toHaveAttribute('aria-hidden', 'true');
  });

  test.each([
    ['2027-06-14', 'Jun 14', 'June 14, 2027'],
    ['2027-01-05', 'Jan 5', 'January 5, 2027'],
    ['2026-12-31', 'Dec 31', 'December 31, 2026'],
  ])('%s reads %s and %s in any time zone', (isoDate, short, long) => {
    expect(shortVisitDate(isoDate)).toBe(short);
    expect(longVisitDate(isoDate)).toBe(long);
  });

  test('the featured card and the shelf card each show their own pick date, and an unpicked park none', async () => {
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
          <TripDraftProvider
            initialSelections={[
              { parkId: 'a', visitDate: '2027-06-14' },
              { parkId: 'b', visitDate: '2027-07-02' },
            ]}
            initialVisitDate={null}
          >
            <MemoryRouter>
              <ParksList onNeedVisitDate={jest.fn()} />
            </MemoryRouter>
          </TripDraftProvider>
        </ApiProvider>
      </QueryClientProvider>,
    );

    await screen.findByText('Park c');
    expect(
      screen.getAllByText(/^Visiting /).map((tag) => tag.textContent),
    ).toEqual(['Visiting June 14, 2027', 'Visiting July 2, 2027']);
  });
});

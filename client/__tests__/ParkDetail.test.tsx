import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import ParkDetail from '../src/components/ParkDetail';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

test('labels the park topics as History', () => {
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={stubApis()}>
        <TripDraftProvider>
          <MemoryRouter>
            <ParkDetail
              park={{
                parkId: 'zion',
                name: 'Zion',
                activities: [],
                topics: ['Geology'],
              }}
              selected={false}
              onToggle={jest.fn()}
              onClose={jest.fn()}
            />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

  expect(screen.getByText('History')).toBeInTheDocument();
  expect(screen.queryByText('Historical relevance')).not.toBeInTheDocument();
});

const renderDetail = (
  park: Partial<Park> = {},
  { selected = false, onToggle = jest.fn() } = {},
) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={stubApis()}>
        <TripDraftProvider>
          <MemoryRouter>
            <ParkDetail
              park={{
                parkId: 'zion',
                name: 'Zion',
                description: 'About Zion',
                activities: [],
                topics: [],
                ...park,
              }}
              selected={selected}
              onToggle={onToggle}
              onClose={jest.fn()}
            />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('park sheet actions', () => {
  test.each([
    ['a park with a photo', { image: 'https://www.nps.gov/zion.jpg' }],
    ['a park without a photo', {}],
  ])('puts save and Add to trip on the hero of %s', (_, park) => {
    renderDetail(park);

    const hero = screen.getByRole('figure');

    expect(
      within(hero).getByRole('button', { name: 'Save Zion', pressed: false }),
    ).toBeInTheDocument();
    expect(
      within(hero).getByRole('button', { name: 'Add to trip' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('dialog').querySelector('footer, [class*=footer]'),
    ).toBeNull();
  });

  test('Add to trip toggles the pick and reads Remove once picked', () => {
    const onToggle = jest.fn();
    const { unmount } = renderDetail({}, { onToggle });

    fireEvent.click(screen.getByRole('button', { name: 'Add to trip' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
    unmount();

    renderDetail({}, { selected: true });

    expect(
      screen.getByRole('button', { name: 'Remove from trip' }),
    ).toBeInTheDocument();
  });
});

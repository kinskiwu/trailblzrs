import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import ParkDetail from '../src/components/ParkDetail';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import { newQueryClient, stubApis } from './support/stubApis';

test('labels the park topics as History', () => {
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={stubApis()}>
        <TripDraftProvider
          initialSelections={[]}
          initialVisitDate={null}
        >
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

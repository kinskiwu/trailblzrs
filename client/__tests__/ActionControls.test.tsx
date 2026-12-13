import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ActionControls from '../src/components/ActionControls';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';

const renderControls = () =>
  render(
    <MemoryRouter>
      <TripDraftProvider>
        <ActionControls />
      </TripDraftProvider>
    </MemoryRouter>,
  );

describe('ActionControls state filter', () => {
  test('offers every state and territory code the park catalog uses, and no visit date', () => {
    renderControls();

    const codes = Array.from(
      screen.getByRole<HTMLSelectElement>('combobox', { name: 'State' })
        .options,
      (option) => option.value,
    ).filter(Boolean);

    expect(screen.queryByLabelText('Visit date')).not.toBeInTheDocument();
    expect(codes).toHaveLength(56);
    expect(codes).toEqual(
      expect.arrayContaining(['DC', 'PR', 'VI', 'GU', 'AS', 'MP', 'CA']),
    );
  });
});

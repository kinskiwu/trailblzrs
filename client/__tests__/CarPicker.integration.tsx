import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import CarPicker from '../src/components/CarPicker';
import type { LookedUpVehicle } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const car: LookedUpVehicle = {
  vehicleId: 1,
  label: '2025 Test Sedan',
  mpg: 30,
  fuelType: 'Regular Gasoline',
  passengers: 2,
  pricePerGallon: 3.5,
};

const renderPicker = () =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          vehicles: { getYears: jest.fn().mockResolvedValue([]) },
        })}
      >
        <CarPicker
          value={car}
          onChange={jest.fn()}
        />
      </ApiProvider>
    </QueryClientProvider>,
  );

const chooser = () => screen.queryByRole('group', { name: 'Choose your car' });

describe('CarPicker', () => {
  test('a tap outside closes the chooser, a tap inside keeps it open', () => {
    renderPicker();
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));

    fireEvent.pointerDown(screen.getByLabelText('Year'));
    expect(chooser()).toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    expect(chooser()).not.toBeInTheDocument();
  });
});

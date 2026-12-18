import { useState, type ReactNode } from 'react';
import {
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import CarFields from '../src/components/CarFields';
import { useDefaultVehicle } from '../src/queries/vehicles';
import type { VehicleSettings } from '../src/types';
import {
  newQueryClient,
  stubApis,
  type ApiOverrides,
} from './support/stubApis';

const SIENNA: VehicleSettings = {
  vehicleId: 48904,
  label: '2025 Toyota Sienna 2WD',
  mpg: 36,
  fuelType: 'Regular Gasoline',
  passengers: 1,
  pricePerGallon: 3.64,
};

const OUTAGE = new Error('503 Service Unavailable');
const COST_LINE = 'Fuel cost ≈ $89 for 884 mi';

const Harness = ({
  initial,
  miles,
}: {
  initial: VehicleSettings | null;
  miles: number;
}) => {
  const [vehicle, setVehicle] = useState(initial);
  return (
    <CarFields
      vehicle={vehicle}
      miles={miles}
      onChange={setVehicle}
    />
  );
};

const withApis = (overrides: ApiOverrides = {}) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={stubApis(overrides)}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  return Wrapper;
};

const renderFields = (
  initial: VehicleSettings | null,
  miles: number,
  overrides?: ApiOverrides,
) =>
  render(
    <Harness
      initial={initial}
      miles={miles}
    />,
    { wrapper: withApis(overrides) },
  );

const openPanel = () =>
  fireEvent.click(
    screen.getByRole('button', { name: /Car and gas|mpg|Change/ }),
  );

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('CarFields', () => {
  test('shows what the fields are for and the fuel cost they give', () => {
    renderFields(SIENNA, 884);
    openPanel();

    expect(screen.getAllByText(COST_LINE)).toHaveLength(2);
    expect(screen.getByText('Fuel economy (mpg)')).toBeInTheDocument();
    expect(screen.queryByText('City and highway')).not.toBeInTheDocument();
  });

  test.each([
    {
      state: 'a route with no miles yet',
      vehicle: SIENNA,
      miles: 0,
      hint: 'Add parks to see the fuel cost.',
    },
    {
      state: 'a missing gas price after a fueleconomy.gov outage',
      vehicle: { ...SIENNA, pricePerGallon: Number.NaN },
      miles: 884,
      hint: /gas prices are unavailable/i,
    },
  ])('explains why there is no cost for $state', ({ vehicle, miles, hint }) => {
    renderFields(vehicle, miles, {
      vehicles: { getFuelPrices: jest.fn().mockRejectedValue(OUTAGE) },
    });
    openPanel();

    expect(screen.getAllByText(hint).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Fuel cost ≈/)).not.toBeInTheDocument();
  });

  test('a typed gas price brings the cost back', () => {
    renderFields({ ...SIENNA, pricePerGallon: Number.NaN }, 884);
    openPanel();
    type('Gas price per gallon', '3.64');

    expect(screen.getAllByText(COST_LINE)).toHaveLength(2);
  });

  test('a hand-entered car works with the car lookup down', async () => {
    renderFields(null, 884, {
      vehicles: {
        getVehicle: jest.fn().mockRejectedValue(OUTAGE),
        getFuelPrices: jest.fn().mockResolvedValue({
          regular: 3.64,
          midgrade: 4,
          premium: 4.5,
          diesel: 4,
        }),
      },
    });
    openPanel();
    await waitFor(() =>
      expect(screen.getByLabelText('Gas price per gallon')).toHaveValue(3.64),
    );
    type('Fuel economy (mpg)', '36');

    expect(screen.getAllByText(COST_LINE)).toHaveLength(2);

    expect(screen.getByLabelText('Travelers')).toHaveTextContent('1');
  });
});

describe('default vehicle', () => {
  test('starts a new trip with one traveler', async () => {
    const { result } = renderHook(() => useDefaultVehicle(), {
      wrapper: withApis(),
    });

    await waitFor(() => expect(result.current.data?.passengers).toBe(1));
  });
});

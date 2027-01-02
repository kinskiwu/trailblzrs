import { useState, type ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import CarFields from '../src/components/CarFields';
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

const HAND_ENTERED: VehicleSettings = {
  label: 'Your car',
  mpg: 30,
  passengers: 2,
  pricePerGallon: 3.5,
};

const OUTAGE = new Error('503 Service Unavailable');
const COST_LINE = 'Fuel cost ≈ $89 for 884 mi';

const Harness = ({
  initial,
  miles,
  initialFees,
}: {
  initial: VehicleSettings | null;
  miles: number;
  initialFees?: number;
}) => {
  const [vehicle, setVehicle] = useState(initial);
  const [feesAndTolls, setFeesAndTolls] = useState(initialFees);
  return (
    <CarFields
      vehicle={vehicle}
      miles={miles}
      feesAndTolls={feesAndTolls}
      onChange={setVehicle}
      onFeesChange={setFeesAndTolls}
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
  initialFees?: number,
) =>
  render(
    <Harness
      initial={initial}
      miles={miles}
      initialFees={initialFees}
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
      state: 'a route that is not planned yet',
      vehicle: SIENNA,
      miles: 0,
      hint: /appears once your route is planned/i,
    },
    {
      state: 'a cleared gas price while prices load fine',
      vehicle: { ...SIENNA, pricePerGallon: Number.NaN },
      miles: 884,
      hint: /enter a gas price above \$0/i,
    },
    {
      state: 'a fuel with no gallon price, such as electricity',
      vehicle: { ...SIENNA, fuelType: 'Electricity', pricePerGallon: 0 },
      miles: 884,
      hint: /enter a gas price above \$0/i,
    },
  ])('explains why there is no cost for $state', ({ vehicle, miles, hint }) => {
    renderFields(vehicle, miles);
    openPanel();

    expect(screen.getAllByText(hint).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Fuel cost ≈/)).not.toBeInTheDocument();
  });

  test('a hand-entered car works with the car and price lookups down', async () => {
    renderFields(null, 884, {
      vehicles: {
        getVehicle: jest.fn().mockRejectedValue(OUTAGE),
        getFuelPrices: jest.fn().mockRejectedValue(OUTAGE),
      },
    });
    openPanel();
    await waitFor(() =>
      expect(screen.getByLabelText('Travelers')).toHaveTextContent('1'),
    );
    type('Fuel economy (mpg)', '36');

    expect(
      await screen.findAllByText(/gas prices are unavailable/i),
    ).not.toHaveLength(0);

    type('Gas price per gallon', '3.64');

    expect(screen.getAllByText(COST_LINE)).toHaveLength(2);
  });
});

describe('a hand-entered mpg', () => {
  const MPG_LABEL = 'Fuel economy (mpg)';

  test.each(['', '4', '151'])(
    'of "%s" shows the allowed range on leaving the field, until it is fixed',
    (value) => {
      renderFields(HAND_ENTERED, 884);
      openPanel();
      const input = screen.getByLabelText(MPG_LABEL);

      type(MPG_LABEL, value);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      fireEvent.blur(input);

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Enter fuel economy from 5 to 150 mpg',
      );
      expect(input).toBeInvalid();
      expect(input).toHaveAccessibleDescription(
        'Enter fuel economy from 5 to 150 mpg',
      );

      type(MPG_LABEL, '40');

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(input).toBeValid();
    },
  );
});

describe('entrance fees and tolls', () => {
  const FEES_LABEL = 'Entrance fees and tolls (optional)';

  test('default to 0, and a trip saved without them keeps the fuel-only cost', () => {
    renderFields(SIENNA, 884);
    openPanel();

    expect(screen.getByLabelText(FEES_LABEL)).toHaveValue(0);
    expect(screen.getByLabelText(FEES_LABEL)).toHaveAttribute(
      'inputmode',
      'decimal',
    );
    expect(screen.getAllByText(COST_LINE)).toHaveLength(2);
  });

  test('an amount joins the fuel cost in the trip cost, and stands alone with no gas price', () => {
    const { unmount } = renderFields(SIENNA, 884);
    openPanel();
    type(FEES_LABEL, '35');

    expect(screen.getAllByText('Trip cost ≈ $124')).toHaveLength(2);

    unmount();
    renderFields({ ...SIENNA, pricePerGallon: Number.NaN }, 884);
    openPanel();
    type(FEES_LABEL, '35');

    expect(screen.getAllByText('Trip cost ≈ $35')).toHaveLength(2);
  });

  test('a negative amount is refused and the trip cost stays as it was', () => {
    renderFields(SIENNA, 884, undefined, 35);
    openPanel();
    const input = screen.getByLabelText(FEES_LABEL);
    Object.defineProperty(input, 'validity', {
      configurable: true,
      value: { badInput: true },
    });
    type(FEES_LABEL, '');

    expect(screen.getAllByText('Trip cost ≈ $124')).toHaveLength(2);

    Object.defineProperty(input, 'validity', {
      configurable: true,
      value: { badInput: false },
    });
    type(FEES_LABEL, '-5');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter an amount from $0 to $100,000',
    );
    expect(screen.getAllByText('Trip cost ≈ $124')).toHaveLength(2);
  });

  test.each(['-5', '100001'])(
    'an amount of %s stays with its error on leaving the field, and is not used until it is fixed',
    (value) => {
      renderFields(SIENNA, 884, undefined, 35);
      openPanel();
      const input = screen.getByLabelText(FEES_LABEL);

      type(FEES_LABEL, value);
      fireEvent.blur(input);

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Enter an amount from $0 to $100,000',
      );
      expect(input).toHaveDisplayValue(value);
      expect(input).toBeInvalid();
      expect(input).toHaveAccessibleDescription(
        'Enter an amount from $0 to $100,000',
      );
      expect(screen.getAllByText('Trip cost ≈ $124')).toHaveLength(2);

      type(FEES_LABEL, '40');
      fireEvent.blur(input);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getAllByText('Trip cost ≈ $129')).toHaveLength(2);
    },
  );
});

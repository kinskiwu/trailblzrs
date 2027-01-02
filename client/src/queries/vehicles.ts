import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useApi, type Apis } from '../api/ApiProvider';
import {
  DEFAULT_PASSENGERS,
  DEFAULT_VEHICLE_ID,
  pricePerGallonFor,
} from '../lib/fuel';
import type { FuelPrices, VehicleSettings } from '../types';

const VEHICLE_DATA_STALE_MS = 24 * 60 * 60 * 1000;
const UNKNOWN_PRICE = Number.NaN;

const currentPrice = (
  fuelType: string,
  prices: FuelPrices | null | undefined,
) => (prices ? pricePerGallonFor(fuelType, prices) : UNKNOWN_PRICE);

const lookupOptions = {
  staleTime: VEHICLE_DATA_STALE_MS,
  networkMode: 'offlineFirst',
  retry: false,
} as const;

const fuelPricesOptions = (vehicles: Apis['vehicles']) =>
  queryOptions({
    queryKey: ['vehicles', 'fuel-prices'],
    queryFn: () => vehicles.getFuelPrices(),
    ...lookupOptions,
  });

const vehicleSpecOptions = (vehicles: Apis['vehicles'], vehicleId: number) =>
  queryOptions({
    queryKey: ['vehicles', 'spec', vehicleId],
    queryFn: () => vehicles.getVehicle(vehicleId),
    ...lookupOptions,
  });

const loadVehicleSettings = async (
  vehicles: Apis['vehicles'],
  queryClient: QueryClient,
  vehicleId: number,
  passengers: number,
): Promise<VehicleSettings> => {
  const [spec, prices] = await Promise.all([
    queryClient.fetchQuery(vehicleSpecOptions(vehicles, vehicleId)),
    queryClient.fetchQuery(fuelPricesOptions(vehicles)).catch(() => null),
  ]);
  return {
    vehicleId: spec.vehicleId,
    label: spec.label,
    mpg: spec.mpg,
    fuelType: spec.fuelType,
    passengers,
    pricePerGallon: currentPrice(spec.fuelType, prices),
  };
};

export const useFuelPrices = () => {
  const { vehicles } = useApi();
  return useQuery(fuelPricesOptions(vehicles));
};

/** A trip's car, with the current gas price where the trip stores none. */
export const useTripVehicle = (vehicle: VehicleSettings | undefined) => {
  const { data: prices } = useFuelPrices();
  if (vehicle?.pricePerGallon !== 0) return vehicle;
  return {
    ...vehicle,
    pricePerGallon: currentPrice(vehicle.fuelType ?? 'Regular', prices),
  };
};

export const useVehicleSpec = (vehicleId: number) => {
  const { vehicles } = useApi();
  return useQuery({
    ...vehicleSpecOptions(vehicles, vehicleId),
    enabled: vehicleId > 0,
  });
};

export const useDefaultVehicle = () => {
  const { vehicles } = useApi();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['vehicles', 'default'],
    queryFn: () =>
      loadVehicleSettings(
        vehicles,
        queryClient,
        DEFAULT_VEHICLE_ID,
        DEFAULT_PASSENGERS,
      ),
    ...lookupOptions,
    staleTime: ({ state }) =>
      Number.isNaN(state.data?.pricePerGallon) ? 0 : VEHICLE_DATA_STALE_MS,
  });
};

export const useSelectVehicle = () => {
  const { vehicles } = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      vehicleId,
      passengers,
    }: {
      vehicleId: number;
      passengers: number;
    }) => loadVehicleSettings(vehicles, queryClient, vehicleId, passengers),
    networkMode: 'offlineFirst',
  });
};

const useMenu = <T>(
  key: (string | number)[],
  enabled: boolean,
  fetchMenu: () => Promise<T>,
) =>
  useQuery({
    queryKey: ['vehicles', 'menu', ...key],
    queryFn: fetchMenu,
    enabled,
    ...lookupOptions,
  });

export const useVehicleYears = (enabled: boolean) => {
  const { vehicles } = useApi();
  return useMenu(['years'], enabled, () => vehicles.getYears());
};

export const useVehicleMakes = (year: string) => {
  const { vehicles } = useApi();
  return useMenu(['makes', year], year !== '', () => vehicles.getMakes(year));
};

export const useVehicleModels = (year: string, make: string) => {
  const { vehicles } = useApi();
  return useMenu(['models', year, make], make !== '', () =>
    vehicles.getModels(year, make),
  );
};

export const useVehicleOptions = (
  year: string,
  make: string,
  model: string,
) => {
  const { vehicles } = useApi();
  return useMenu(['options', year, make, model], model !== '', () =>
    vehicles.getOptions(year, make, model),
  );
};

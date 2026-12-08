import { createContext, useContext, type ReactNode } from 'react';
import type { AuthApi } from './AuthApi';
import type { FavoritesApi } from './FavoritesApi';
import type { ForecastApi } from './ForecastApi';
import type { ParksApi } from './ParksApi';
import type { PlanApi } from './PlanApi';
import type { TripsApi } from './TripsApi';
import type { VehiclesApi } from './VehiclesApi';

export interface Apis {
  auth: Pick<AuthApi, keyof AuthApi>;
  favorites: Pick<FavoritesApi, keyof FavoritesApi>;
  parks: Pick<ParksApi, keyof ParksApi>;
  trips: Pick<TripsApi, keyof TripsApi>;
  plan: Pick<PlanApi, keyof PlanApi>;
  vehicles: Pick<VehiclesApi, keyof VehiclesApi>;
  forecast: Pick<ForecastApi, keyof ForecastApi>;
}

const ApiContext = createContext<Apis | null>(null);

export const ApiProvider = ({
  apis,
  children,
}: {
  apis: Apis;
  children: ReactNode;
}) => <ApiContext.Provider value={apis}>{children}</ApiContext.Provider>;

export const useApi = (): Apis => {
  const apis = useContext(ApiContext);
  if (!apis) throw new Error('useApi must be used within an ApiProvider');
  return apis;
};

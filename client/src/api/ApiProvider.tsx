import { createContext, useContext, type ReactNode } from 'react';
import type { ParksApi } from './ParksApi';
import type { TripsApi } from './TripsApi';

export interface Apis {
  parks: Pick<ParksApi, keyof ParksApi>;
  trips: Pick<TripsApi, keyof TripsApi>;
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

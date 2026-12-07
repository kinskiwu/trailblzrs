import { createContext, type ReactNode } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';

interface GoogleMapsConfig {
  apiKey?: string;
  mapId?: string;
}

export const GoogleMapsConfigContext = createContext<GoogleMapsConfig>({});

interface GoogleMapsProviderProps extends GoogleMapsConfig {
  children: ReactNode;
}

const GoogleMapsProvider = ({
  apiKey,
  mapId,
  children,
}: GoogleMapsProviderProps) =>
  apiKey && mapId ? (
    <GoogleMapsConfigContext value={{ apiKey, mapId }}>
      <APIProvider apiKey={apiKey}>{children}</APIProvider>
    </GoogleMapsConfigContext>
  ) : (
    <GoogleMapsConfigContext value={{}}>{children}</GoogleMapsConfigContext>
  );

export default GoogleMapsProvider;

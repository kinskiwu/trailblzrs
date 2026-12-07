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
}: GoogleMapsProviderProps) => (
  <GoogleMapsConfigContext value={{ apiKey, mapId }}>
    {apiKey ? <APIProvider apiKey={apiKey}>{children}</APIProvider> : children}
  </GoogleMapsConfigContext>
);

export default GoogleMapsProvider;

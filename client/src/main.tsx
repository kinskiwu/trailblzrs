import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import './styles/tokens.css';
import './styles/base.css';
import { BrowserRouter } from 'react-router';
import { QueryClientProvider, onlineManager } from '@tanstack/react-query';
import App from './App';
import { ApiProvider } from './api/ApiProvider';
import { AuthApi } from './api/AuthApi';
import { FavoritesApi } from './api/FavoritesApi';
import { ForecastApi } from './api/ForecastApi';
import { ParksApi } from './api/ParksApi';
import { PlanApi } from './api/PlanApi';
import { TripsApi } from './api/TripsApi';
import { VehiclesApi } from './api/VehiclesApi';
import AuthGate from './components/AuthGate';
import GoogleMapsProvider from './components/GoogleMapsProvider';
import UpdatePrompt from './components/UpdatePrompt';
import { NearMeProvider } from './contexts/NearMeContext';
import { TripDraftProvider } from './contexts/TripDraftContext';
import { createQueryClient } from './queries/createQueryClient';

// Query v5 starts online and hears only later online and offline events.
onlineManager.setOnline(navigator.onLine);

const queryClient = createQueryClient();
const apis = {
  auth: new AuthApi(),
  favorites: new FavoritesApi(),
  parks: new ParksApi(),
  trips: new TripsApi(),
  plan: new PlanApi(),
  vehicles: new VehiclesApi(),
  forecast: new ForecastApi(),
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ApiProvider apis={apis}>
        <TripDraftProvider>
          <NearMeProvider>
            <GoogleMapsProvider
              apiKey={import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY}
              mapId={import.meta.env.VITE_GOOGLE_MAPS_MAP_ID}
            >
              <BrowserRouter>
                <AuthGate>
                  <App />
                </AuthGate>
                <UpdatePrompt />
              </BrowserRouter>
            </GoogleMapsProvider>
          </NearMeProvider>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>
  </StrictMode>,
);

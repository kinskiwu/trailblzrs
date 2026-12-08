import { useQuery } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import { daysUntil } from '../lib/tripLabel';

const FORECAST_STALE_MS = 3_600_000;
const FORECAST_WINDOW_DAYS = 7;

// NWS publishes about 7 days ahead; earlier days have no live forecast to fetch.
export const useForecast = (
  parkId: string,
  visitDate: string,
  today: string,
) => {
  const { forecast } = useApi();
  const daysAhead = daysUntil(visitDate, new Date(`${today}T00:00:00`));
  return useQuery({
    queryKey: ['forecast', parkId, visitDate],
    queryFn: () => forecast.getForecast(parkId, visitDate),
    enabled: daysAhead >= 0 && daysAhead <= FORECAST_WINDOW_DAYS,
    staleTime: FORECAST_STALE_MS,
    networkMode: 'offlineFirst',
    retry: false,
  });
};

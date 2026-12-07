import type { StoredDay } from '../types';

export const visitOrder = (route: {
  days: Pick<StoredDay, 'parkIds'>[];
}): string[] => [...new Set(route.days.flatMap((day) => day.parkIds))];

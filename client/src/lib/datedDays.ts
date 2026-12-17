import type { DatedTripDay, TripDay } from '../types';

export const datedDays = (days: TripDay[]): DatedTripDay[] =>
  days.filter((day): day is DatedTripDay => day.date !== undefined);

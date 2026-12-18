import type { Place } from '../types.js';
import type { GeocodingService } from './geocodingService.js';
import type { TripsService } from './tripsService.js';

export const RECENT_START_LIMIT = 5;

export interface ResolvedPlaces {
  get(placeId: string): Place | undefined;
  set(placeId: string, place: Place): unknown;
}

export class RecentStartsService {
  constructor(
    private trips: Pick<TripsService, 'recentStartPlaceIds'>,
    private geocoding: Pick<GeocodingService, 'resolve'>,
    private resolved: ResolvedPlaces,
  ) {}

  async list(ownerId: string): Promise<Place[]> {
    const ids = await this.trips.recentStartPlaceIds(
      ownerId,
      RECENT_START_LIMIT,
    );
    const places = await Promise.all(ids.map((id) => this.place(id)));
    return places.filter((place): place is Place => place !== null);
  }

  // Recent starts are a convenience: one that no longer resolves is left out rather than failing the list.
  private async place(placeId: string): Promise<Place | null> {
    const known = this.resolved.get(placeId);
    if (known) return known;
    try {
      const place = await this.geocoding.resolve(placeId);
      this.resolved.set(placeId, place);
      return place;
    } catch {
      return null;
    }
  }
}

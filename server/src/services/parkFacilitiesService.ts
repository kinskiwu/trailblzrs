import type axios from 'axios';
import type { Campground } from '../models/campgroundModel.js';
import type { ParkFacilities as ParkFacilitiesModel } from '../models/parkFacilitiesModel.js';
import type { Park } from '../models/parkModel.js';
import type { FacilityPlace, ParkFacilities } from '../types.js';
import {
  errorMessage,
  NotFoundError,
  UpstreamUnavailableError,
} from '../errors.js';
import {
  fuelInside,
  type NpsAmenity,
  type NpsVisitorCenter,
  type StoredCampground,
  nearestFirst,
  toCampgroundSummary,
  toRestrooms,
  toVisitorCenter,
} from './parkFacilitiesParsing.js';
import { parkCodeOf } from './parksService.js';
import { UPSTREAM_TIMEOUT_MS } from './upstream.js';

const AMENITIES_URL = 'https://developer.nps.gov/api/v1/amenities/parksplaces';
const VISITOR_CENTERS_URL = 'https://developer.nps.gov/api/v1/visitorcenters';
const ALL_AMENITIES_LIMIT = 200;
const VISITOR_CENTERS_LIMIT = 50;
const PARK_FIELDS = 'parkCode npsLink geolocation enrichedAt';
const FACILITIES_FRESH_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredPlace {
  id: string;
  name: string;
  url?: string | null;
}

interface StoredFacilities {
  parkCode?: string | null;
  restrooms: StoredPlace[];
  visitorCenters: (StoredPlace & {
    lat?: number | null;
    lon?: number | null;
  })[];
  checkedAt: Date;
}

const toPlace = ({ id, name, url }: StoredPlace): FacilityPlace =>
  url ? { id, name, url } : { id, name };

interface CampgroundSection {
  campgrounds: StoredCampground[];
  campgroundsSyncedAt: Date | null;
}

const view = (
  { parkCode, restrooms, visitorCenters, checkedAt }: StoredFacilities,
  { campgrounds, campgroundsSyncedAt }: CampgroundSection,
  stale: boolean,
): ParkFacilities => ({
  restrooms: restrooms.map(toPlace),
  visitorCenters: visitorCenters.map((center) => ({
    ...toPlace(center),
    lat: center.lat ?? null,
    lon: center.lon ?? null,
  })),
  campgrounds: campgrounds.filter(({ name }) => name).map(toCampgroundSummary),
  campgroundsSyncedAt,
  checkedAt,
  stale,
  ...fuelInside(parkCode ?? undefined),
});

export class ParkFacilitiesService {
  constructor(
    private http: Pick<typeof axios, 'get'>,
    private npsApiKey: string,
    private facilitiesModel: Pick<
      typeof ParkFacilitiesModel,
      'findOne' | 'updateOne'
    >,
    private parkModel: Pick<typeof Park, 'findOne'>,
    private campgroundModel: Pick<typeof Campground, 'find'>,
    private now: () => number,
  ) {}

  /**
   * A stored copy under 7 days old is served as is; otherwise NPS is asked,
   * and an NPS failure falls back to the stored copy marked stale. The
   * catalog sync's campgrounds are read on every request, never stored here.
   * @throws NotFoundError when the park is not in the database
   * @throws UpstreamUnavailableError when NPS fails and nothing is stored
   */
  async getFacilities(parkId: string): Promise<ParkFacilities> {
    const [stored, park, campgrounds] = await Promise.all([
      this.facilitiesModel.findOne({ parkId }, null, { lean: true }),
      this.parkModel.findOne({ parkId }, PARK_FIELDS, { lean: true }),
      this.campgroundModel.find({ parkId }, null, {
        lean: true,
        sort: { name: 1 },
        collation: { locale: 'en' },
      }),
    ]);
    const campgroundSection = {
      campgrounds,
      campgroundsSyncedAt: park?.enrichedAt?.campgrounds ?? null,
    };
    if (
      stored &&
      this.now() - stored.checkedAt.getTime() < FACILITIES_FRESH_MS
    ) {
      return view(stored, campgroundSection, false);
    }

    if (!park) {
      throw new NotFoundError('Park');
    }

    let fresh: StoredFacilities;
    try {
      fresh = await this.fetchFacilities(park);
    } catch (error) {
      if (!stored) {
        throw new UpstreamUnavailableError('Park facilities are unavailable', {
          cause: error,
        });
      }
      console.warn(
        `NPS facilities unavailable for ${parkId}: ${errorMessage(error)}`,
      );
      return view(
        { ...stored, parkCode: stored.parkCode ?? parkCodeOf(park) },
        campgroundSection,
        true,
      );
    }

    try {
      await this.facilitiesModel.updateOne(
        { parkId },
        { $set: fresh },
        { upsert: true },
      );
    } catch (error) {
      console.warn(
        `Storing facilities failed for ${parkId}: ${errorMessage(error)}`,
      );
    }
    return view(fresh, campgroundSection, false);
  }

  private async fetchFacilities(
    park: Parameters<typeof parkCodeOf>[0] & {
      geolocation?: {
        latitude?: number | null;
        longitude?: number | null;
      } | null;
    },
  ): Promise<StoredFacilities> {
    const parkCode = parkCodeOf(park);
    if (!parkCode) {
      throw new Error('park has no NPS park code');
    }
    const request = (url: string, limit: number) =>
      this.http.get<{ data: unknown[] }>(url, {
        params: { parkCode, limit },
        headers: { 'X-Api-Key': this.npsApiKey },
        timeout: UPSTREAM_TIMEOUT_MS,
      });
    const [amenities, centers] = await Promise.all([
      request(AMENITIES_URL, ALL_AMENITIES_LIMIT),
      request(VISITOR_CENTERS_URL, VISITOR_CENTERS_LIMIT),
    ]);
    const { latitude, longitude } = park.geolocation ?? {};

    return {
      parkCode,
      checkedAt: new Date(this.now()),
      restrooms: toRestrooms((amenities.data.data as NpsAmenity[][]).flat()),
      visitorCenters: nearestFirst(
        (centers.data.data as NpsVisitorCenter[]).map(toVisitorCenter),
        typeof latitude === 'number' && typeof longitude === 'number'
          ? { lat: latitude, lon: longitude }
          : null,
      ),
    };
  }
}

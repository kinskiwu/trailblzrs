import type axios from 'axios';
import { errorMessage } from '../errors.js';
import type { Campground } from '../models/campgroundModel.js';
import type { Park } from '../models/parkModel.js';
import { fetchNpsPages } from './npsPages.js';
import {
  campingByPark,
  petsByPark,
  petsOf,
  toCampground,
  winterByPark,
  winterOf,
  type NpsCampground,
  type NpsThingToDo,
} from './parkEnrichment.js';

const NPS_CAMPGROUNDS_URL = 'https://developer.nps.gov/api/v1/campgrounds';
const NPS_THINGS_TO_DO_URL = 'https://developer.nps.gov/api/v1/thingstodo';
const NPS_PAGE_LIMIT = 500;
const WRITE_BATCH_SIZE = 100;

const inBatches = async <Operation>(
  operations: Operation[],
  write: (batch: Operation[]) => Promise<unknown>,
) => {
  for (let i = 0; i < operations.length; i += WRITE_BATCH_SIZE) {
    await write(operations.slice(i, i + WRITE_BATCH_SIZE));
  }
};

/** Writes the cross-park NPS sources to the parks and the campgrounds collection. */
export class CatalogEnrichment {
  constructor(
    private http: Pick<typeof axios, 'get'>,
    private apiKey: string,
    private parkModel: Pick<typeof Park, 'bulkWrite'>,
    private campgroundModel: Pick<
      typeof Campground,
      'bulkWrite' | 'deleteMany'
    >,
    private now: () => number,
    private logger: Pick<Console, 'info' | 'warn'>,
  ) {}

  /**
   * Runs each source alone. A source writes only once every page of it has
   * arrived, and a failed source is logged and leaves its stored data as it was.
   */
  async sync(parkIdByCode: Map<string, string>): Promise<void> {
    await this.runSource('campgrounds', () =>
      this.syncCampgrounds(parkIdByCode),
    );
    await this.runSource('thingstodo', () => this.syncThingsToDo(parkIdByCode));
  }

  private async runSource(name: string, sync: () => Promise<void>) {
    try {
      await sync();
      this.logger.info(`NPS ${name} synced`);
    } catch (error) {
      this.logger.warn(`NPS ${name} sync failed: ${errorMessage(error)}`);
    }
  }

  private async syncCampgrounds(parkIdByCode: Map<string, string>) {
    const startedAt = new Date(this.now());
    const camping = new Map<
      string,
      { campgrounds: number; rvCapable: number }
    >();
    const rows: NonNullable<ReturnType<typeof toCampground>>[] = [];
    await fetchNpsPages<NpsCampground>(
      this.http,
      this.apiKey,
      NPS_CAMPGROUNDS_URL,
      { limit: NPS_PAGE_LIMIT },
      (page) => {
        campingByPark(page, camping);
        for (const campground of page) {
          const row = toCampground(campground, parkIdByCode, startedAt);
          if (row) rows.push(row);
        }
      },
    );

    await inBatches(rows, (batch) =>
      this.campgroundModel.bulkWrite(
        batch.map((row) => ({
          updateOne: {
            filter: { npsId: row.npsId },
            update: { $set: row },
            upsert: true,
          },
        })),
      ),
    );
    await this.campgroundModel.deleteMany({ syncedAt: { $lt: startedAt } });
    await this.writeParks(parkIdByCode, (parkCode) => ({
      camping: camping.get(parkCode) ?? { campgrounds: 0, rvCapable: 0 },
      'enrichedAt.campgrounds': startedAt,
    }));
  }

  private async syncThingsToDo(parkIdByCode: Map<string, string>) {
    const startedAt = new Date(this.now());
    const pets = new Map<string, { entries: number; permitted: number }>();
    const winter = new Map<string, { entries: number; inWinter: number }>();
    await fetchNpsPages<NpsThingToDo>(
      this.http,
      this.apiKey,
      NPS_THINGS_TO_DO_URL,
      { limit: NPS_PAGE_LIMIT },
      (page) => {
        petsByPark(page, pets);
        winterByPark(page, winter);
      },
    );

    await this.writeParks(parkIdByCode, (parkCode) => ({
      pets: petsOf(pets.get(parkCode)),
      winter: winterOf(winter.get(parkCode)),
      'enrichedAt.thingsToDo': startedAt,
    }));
  }

  private writeParks(
    parkIdByCode: Map<string, string>,
    fieldsOf: (parkCode: string) => Record<string, unknown>,
  ) {
    const operations = [...parkIdByCode].map(([parkCode, parkId]) => ({
      updateOne: {
        filter: { parkId },
        update: { $set: fieldsOf(parkCode) },
      },
    }));
    return inBatches(operations, (batch) => this.parkModel.bulkWrite(batch));
  }
}

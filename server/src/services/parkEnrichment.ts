import {
  DESIGNATION_GROUPS,
  PET_MIN_ENTRIES,
  PET_YES_SHARE,
} from './parkVocabulary.js';

export interface NpsCampground {
  id: string;
  parkCode: string;
  name: string;
  latitude: string;
  longitude: string;
  reservationUrl?: string;
  amenities?: {
    toilets?: string[];
    showers?: string[];
    potableWater?: string[];
    cellPhoneReception?: string;
  };
  campsites?: Partial<
    Record<
      | 'totalSites'
      | 'tentOnly'
      | 'rvOnly'
      | 'electricalHookups'
      | 'group'
      | 'horse'
      | 'walkBoatTo'
      | 'other',
      string
    >
  >;
  accessibility?: { rvAllowed?: string };
}

export interface NpsThingToDo {
  relatedParks?: { parkCode: string }[];
  arePetsPermitted?: string;
  season?: string[];
}

export interface CampingCounts {
  campgrounds: number;
  rvCapable: number;
}

export interface PetCounts {
  entries: number;
  permitted: number;
}

export interface WinterCounts {
  entries: number;
  inWinter: number;
}

export type PetLabel = 'yes' | 'limited' | 'unknown';

export const designationGroupOf = (designation = '') =>
  DESIGNATION_GROUPS.find(({ pattern }) => pattern.test(designation))!.value;

// NPS lists zero-cost group and education entries beside real fees, so the
// minimum ignores zeros: a park is free only when nothing it lists costs money.
export const entranceFeeMinOf = (fees: { cost: number }[]) => {
  const charged = fees.map(({ cost }) => cost).filter((cost) => cost > 0);
  return charged.length > 0 ? Math.min(...charged) : 0;
};

const number = (value: string | undefined) => Number(value) || 0;

const isRvCapable = ({ accessibility, campsites }: NpsCampground) =>
  accessibility?.rvAllowed === '1' || number(campsites?.rvOnly) > 0;

/** Folds one page of campgrounds into the per-park counts, and returns them. */
export const campingByPark = (
  page: NpsCampground[],
  counts = new Map<string, CampingCounts>(),
) => {
  for (const campground of page) {
    const park = counts.get(campground.parkCode) ?? {
      campgrounds: 0,
      rvCapable: 0,
    };
    park.campgrounds += 1;
    park.rvCapable += isRvCapable(campground) ? 1 : 0;
    counts.set(campground.parkCode, park);
  }
  return counts;
};

const foldThings = <Counts>(
  page: NpsThingToDo[],
  counts: Map<string, Counts>,
  empty: () => Counts,
  add: (park: Counts, thing: NpsThingToDo) => void,
) => {
  for (const thing of page) {
    const parkCodes = new Set(
      thing.relatedParks?.map(({ parkCode }) => parkCode),
    );
    for (const parkCode of parkCodes) {
      const park = counts.get(parkCode) ?? empty();
      add(park, thing);
      counts.set(parkCode, park);
    }
  }
  return counts;
};

/** Folds one page of things to do into per-park pet counts, and returns them. */
export const petsByPark = (
  page: NpsThingToDo[],
  counts = new Map<string, PetCounts>(),
) =>
  foldThings(
    page,
    counts,
    () => ({ entries: 0, permitted: 0 }),
    (park, thing) => {
      park.entries += 1;
      park.permitted += thing.arePetsPermitted === 'true' ? 1 : 0;
    },
  );

/** Folds one page of things to do into per-park winter counts, and returns them. */
export const winterByPark = (
  page: NpsThingToDo[],
  counts = new Map<string, WinterCounts>(),
) =>
  foldThings(
    page,
    counts,
    () => ({ entries: 0, inWinter: 0 }),
    (park, thing) => {
      park.entries += 1;
      park.inWinter += thing.season?.includes('Winter') ? 1 : 0;
    },
  );

export const petLabel = ({ entries, permitted }: PetCounts): PetLabel => {
  if (entries < PET_MIN_ENTRIES) return 'unknown';
  return permitted / entries >= PET_YES_SHARE ? 'yes' : 'limited';
};

/** The stored `pets` field; a park with no entries reads `unknown`, never `yes`. */
export const petsOf = (counts: PetCounts = { entries: 0, permitted: 0 }) => ({
  label: petLabel(counts),
  ...counts,
});

/** The stored `winter` field; a park with no entries has a share of 0. */
export const winterOf = (
  { entries, inWinter }: WinterCounts = {
    entries: 0,
    inWinter: 0,
  },
) => ({ share: entries > 0 ? inWinter / entries : 0, entries });

/** One `campgrounds` row, or undefined when NPS names a park the catalog lacks. */
export const toCampground = (
  campground: NpsCampground,
  parkIdByCode: Map<string, string>,
  syncedAt: Date,
) => {
  const parkId = parkIdByCode.get(campground.parkCode);
  if (!parkId) return undefined;
  const { amenities, campsites } = campground;
  return {
    npsId: campground.id,
    parkId,
    parkCode: campground.parkCode,
    name: campground.name,
    lat: parseFloat(campground.latitude) || null,
    lon: parseFloat(campground.longitude) || null,
    sites: {
      total: number(campsites?.totalSites),
      tentOnly: number(campsites?.tentOnly),
      rvOnly: number(campsites?.rvOnly),
      electricalHookups: number(campsites?.electricalHookups),
      group: number(campsites?.group),
      horse: number(campsites?.horse),
      walkBoatTo: number(campsites?.walkBoatTo),
      other: number(campsites?.other),
    },
    amenities: {
      toilets: amenities?.toilets ?? [],
      showers: amenities?.showers ?? [],
      potableWater: amenities?.potableWater ?? [],
      cellPhoneReception: amenities?.cellPhoneReception ?? '',
    },
    reservationUrl: campground.reservationUrl ?? '',
    syncedAt,
  };
};

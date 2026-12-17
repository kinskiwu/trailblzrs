export type DemoParkId =
  | 'zion'
  | 'bryce'
  | 'capitol-reef'
  | 'arches'
  | 'canyonlands';

export const DEMO_PARKS: readonly { id: DemoParkId; name: string }[] = [
  { id: 'zion', name: 'Zion' },
  { id: 'bryce', name: 'Bryce Canyon' },
  { id: 'capitol-reef', name: 'Capitol Reef' },
  { id: 'arches', name: 'Arches' },
  { id: 'canyonlands', name: 'Canyonlands' },
];

export const DEMO_START_PICKS: DemoParkId[] = [
  'arches',
  'capitol-reef',
  'bryce',
];

const MILES_PER_DAY = 300;
const SAMPLE_MPG = 25;
const SAMPLE_GAS_PRICE = 3.1;
const DRIVE_FREE_DAYS = 3;

type Stop = DemoParkId | 'vegas';

const SAMPLE_ROAD_MILES: Record<string, number> = {
  'vegas|zion': 160,
  'vegas|bryce': 260,
  'vegas|capitol-reef': 330,
  'vegas|arches': 410,
  'vegas|canyonlands': 420,
  'zion|bryce': 85,
  'zion|capitol-reef': 190,
  'zion|arches': 340,
  'zion|canyonlands': 350,
  'bryce|capitol-reef': 120,
  'bryce|arches': 260,
  'bryce|canyonlands': 270,
  'capitol-reef|arches': 140,
  'capitol-reef|canyonlands': 150,
  'arches|canyonlands': 30,
};

const legMiles = (a: Stop, b: Stop): number =>
  SAMPLE_ROAD_MILES[`${a}|${b}`] ?? SAMPLE_ROAD_MILES[`${b}|${a}`];

export function demoTrip(
  picked: ReadonlySet<DemoParkId>,
): { days: number; miles: number; fuelDollars: number } | null {
  if (picked.size === 0) return null;
  const stops: Stop[] = [
    'vegas',
    ...DEMO_PARKS.map((park) => park.id).filter((id) => picked.has(id)),
    'vegas',
  ];
  const miles = stops
    .slice(1)
    .reduce((sum, stop, i) => sum + legMiles(stops[i], stop), 0);
  return {
    days: DRIVE_FREE_DAYS + Math.ceil(miles / MILES_PER_DAY),
    miles,
    fuelDollars: Math.round((miles / SAMPLE_MPG) * SAMPLE_GAS_PRICE),
  };
}

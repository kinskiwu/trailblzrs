import escapeStringRegexp from 'escape-string-regexp';
import type { ParkFilterDimension, ParkFilters } from '../types.js';
import {
  SCENERY_GROUPS,
  SNOW_ACTIVITIES,
  WINTER_MIN_ENTRIES,
  WINTER_MIN_SHARE,
} from './parkVocabulary.js';

// Activities match with $all, so their counts keep the selection instead of ignoring it.
type IgnorableDimension = Exclude<ParkFilterDimension, 'act'>;

const topicsOf = (groups: string[]) =>
  SCENERY_GROUPS.filter(({ value }) => groups.includes(value)).flatMap(
    ({ topics }) => [...topics],
  );

// A park without winter data never matches, even with a snow activity.
const WINTER_MATCH = {
  winter: { $type: 'object' as const },
  $or: [
    { activities: { $in: [...SNOW_ACTIVITIES] } },
    {
      'winter.share': { $gte: WINTER_MIN_SHARE },
      'winter.entries': { $gte: WINTER_MIN_ENTRIES },
    },
  ],
};

/** The MongoDB match for the filters, leaving out the `ignore` dimension's own clause. */
export const toParkMatch = (
  { q, state, type, act, scene, free, camp, pets, winter }: ParkFilters,
  ignore?: IgnorableDimension,
) => ({
  ...(q && { name: { $regex: escapeStringRegexp(q), $options: 'i' } }),
  ...(ignore !== 'state' && state.length > 0 && { states: { $in: state } }),
  ...(ignore !== 'type' &&
    type.length > 0 && { designationGroup: { $in: type } }),
  ...(act.length > 0 && { activities: { $all: act } }),
  ...(ignore !== 'scene' &&
    scene.length > 0 && { topics: { $in: topicsOf(scene) } }),
  ...(ignore !== 'free' && free && { entranceFeeMin: 0 }),
  ...(ignore !== 'camp' &&
    camp && {
      [camp === 'rv' ? 'camping.rvCapable' : 'camping.campgrounds']: { $gt: 0 },
    }),
  ...(ignore !== 'pets' && pets && { 'pets.label': 'yes' }),
  ...(ignore !== 'winter' && winter && WINTER_MATCH),
});

const countBy = (field: string) => [
  { $unwind: `$${field}` },
  { $group: { _id: `$${field}`, count: { $sum: 1 } } },
];

const sceneCounts = {
  $group: {
    _id: null,
    ...Object.fromEntries(
      SCENERY_GROUPS.map(({ value, topics }) => [
        value,
        {
          $sum: {
            $cond: [
              {
                $gt: [
                  {
                    $size: {
                      $setIntersection: [{ $ifNull: ['$topics', []] }, topics],
                    },
                  },
                  0,
                ],
              },
              1,
              0,
            ],
          },
        },
      ]),
    ),
  },
};

/** One aggregate: the total, then each dimension's counts under every other filter. Activities count within the whole match. */
export const toFacetPipeline = (filters: ParkFilters) => [
  {
    $facet: {
      total: [{ $match: toParkMatch(filters) }, { $count: 'count' }],
      type: [
        { $match: toParkMatch(filters, 'type') },
        { $group: { _id: '$designationGroup', count: { $sum: 1 } } },
      ],
      state: [{ $match: toParkMatch(filters, 'state') }, ...countBy('states')],
      act: [{ $match: toParkMatch(filters) }, ...countBy('activities')],
      scene: [{ $match: toParkMatch(filters, 'scene') }, sceneCounts],
      free: [
        { $match: toParkMatch(filters, 'free') },
        { $match: { entranceFeeMin: 0 } },
        { $count: 'count' },
      ],
      camp: [
        { $match: toParkMatch(filters, 'camp') },
        {
          $group: {
            _id: null,
            any: {
              $sum: { $cond: [{ $gt: ['$camping.campgrounds', 0] }, 1, 0] },
            },
            rv: { $sum: { $cond: [{ $gt: ['$camping.rvCapable', 0] }, 1, 0] } },
          },
        },
      ],
      pets: [
        { $match: toParkMatch(filters, 'pets') },
        { $match: { 'pets.label': 'yes' } },
        { $count: 'count' },
      ],
      winter: [
        { $match: toParkMatch(filters, 'winter') },
        { $match: WINTER_MATCH },
        { $count: 'count' },
      ],
    },
  },
];

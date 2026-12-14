import escapeStringRegexp from 'escape-string-regexp';
import type { ParkFilterDimension, ParkFilters } from '../types.js';
import { SCENERY_GROUPS } from './parkVocabulary.js';

// Activities match with $all, so their counts keep the selection instead of ignoring it.
type IgnorableDimension = Exclude<ParkFilterDimension, 'act'>;

const topicsOf = (groups: string[]) =>
  SCENERY_GROUPS.filter(({ value }) => groups.includes(value)).flatMap(
    ({ topics }) => [...topics],
  );

/** The MongoDB match for the filters, leaving out the `ignore` dimension's own clause. */
export const toParkMatch = (
  { q, state, type, act, scene, free }: ParkFilters,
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
    },
  },
];

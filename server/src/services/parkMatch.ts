import escapeStringRegexp from 'escape-string-regexp';
import type { ParkFilterDimension, ParkFilters } from '../types.js';
import { SCENERY_GROUPS } from './parkVocabulary.js';

const topicsOf = (groups: string[]) =>
  SCENERY_GROUPS.filter(({ value }) => groups.includes(value)).flatMap(
    ({ topics }) => [...topics],
  );

/** The MongoDB match for the filters, leaving out the `ignore` dimension's own clause. */
export const toParkMatch = (
  { q, state, type, act, scene, free }: ParkFilters,
  ignore?: ParkFilterDimension,
) => ({
  ...(q && { name: { $regex: escapeStringRegexp(q), $options: 'i' } }),
  ...(ignore !== 'state' && state.length > 0 && { states: { $in: state } }),
  ...(ignore !== 'type' &&
    type.length > 0 && { designationGroup: { $in: type } }),
  ...(ignore !== 'act' && act.length > 0 && { activities: { $all: act } }),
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
                $gt: [{ $size: { $setIntersection: ['$topics', topics] } }, 0],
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

/** One aggregate: the total, then each dimension's counts under every other filter. */
export const toFacetPipeline = (filters: ParkFilters) => [
  {
    $facet: {
      total: [{ $match: toParkMatch(filters) }, { $count: 'count' }],
      type: [
        { $match: toParkMatch(filters, 'type') },
        { $group: { _id: '$designationGroup', count: { $sum: 1 } } },
      ],
      state: [{ $match: toParkMatch(filters, 'state') }, ...countBy('states')],
      act: [{ $match: toParkMatch(filters, 'act') }, ...countBy('activities')],
      scene: [{ $match: toParkMatch(filters, 'scene') }, sceneCounts],
      free: [
        { $match: toParkMatch(filters, 'free') },
        { $match: { entranceFeeMin: 0 } },
        { $count: 'count' },
      ],
    },
  },
];

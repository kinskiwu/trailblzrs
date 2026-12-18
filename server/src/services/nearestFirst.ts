import type { LatLon } from '../types.js';

const EARTH_RADIUS_MILES = 3958.7613;
// Parks without coordinates sort after every real distance.
const NO_COORDINATES_DISTANCE = 1e9;

const radians = (degrees: unknown) => ({ $degreesToRadians: degrees });
const square = (value: unknown) => ({ $pow: [value, 2] });

const haversineMiles = ({ lat, lon }: LatLon) => ({
  $let: {
    vars: {
      a: {
        $add: [
          square({
            $sin: {
              $divide: [
                radians({ $subtract: ['$geolocation.latitude', lat] }),
                2,
              ],
            },
          }),
          {
            $multiply: [
              { $cos: radians(lat) },
              { $cos: radians('$geolocation.latitude') },
              square({
                $sin: {
                  $divide: [
                    radians({ $subtract: ['$geolocation.longitude', lon] }),
                    2,
                  ],
                },
              }),
            ],
          },
        ],
      },
    },
    in: {
      $multiply: [
        2 * EARTH_RADIUS_MILES,
        { $asin: { $min: [1, { $sqrt: '$$a' }] } },
      ],
    },
  },
});

/** Orders parks by straight-line distance from `near` and adds `distanceMiles` to each park that has coordinates. */
export const nearestFirst = (near: LatLon) =>
  [
    {
      $addFields: {
        distanceMiles: {
          $cond: [
            {
              $and: [
                { $isNumber: '$geolocation.latitude' },
                { $isNumber: '$geolocation.longitude' },
              ],
            },
            haversineMiles(near),
            '$$REMOVE',
          ],
        },
      },
    },
    {
      $addFields: {
        distanceKey: { $ifNull: ['$distanceMiles', NO_COORDINATES_DISTANCE] },
      },
    },
    { $sort: { distanceKey: 1, name: 1, _id: 1 } },
  ] as const;

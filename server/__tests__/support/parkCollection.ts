import { jest } from '@jest/globals';
import type { Park } from '../../src/models/parkSchema.js';

type StoredPark = Record<string, unknown> & { parkId: string };
type Filter = {
  parkId?: { $in: string[] };
  name?: { $regex: string; $options?: string };
  states?: string;
};
type FindOptions = { sort?: { name: 1 }; skip?: number; limit?: number };
type UpsertOp = {
  updateOne: {
    filter: { parkId: string };
    update: { $set: Record<string, unknown> };
  };
};

const matches = (park: StoredPark, filter: Filter) =>
  (!filter.parkId || filter.parkId.$in.includes(park.parkId)) &&
  (!filter.name ||
    new RegExp(filter.name.$regex, filter.name.$options).test(
      String(park.name),
    )) &&
  (!filter.states || (park.states as string[]).includes(filter.states));

/** An in-memory Park collection that understands only the filters ParksService sends. */
export const fakeParkCollection = (initial: StoredPark[] = []) => {
  const parks = new Map(initial.map((park) => [park.parkId, park]));

  const find = jest.fn(
    async (
      filter: Filter = {},
      _projection?: unknown,
      options: FindOptions = {},
    ) => {
      const found = [...parks.values()]
        .filter((park) => matches(park, filter))
        .sort((a, b) => String(a.name).localeCompare(String(b.name)));
      const start = options.skip ?? 0;
      return found.slice(start, start + (options.limit ?? found.length));
    },
  );
  const countDocuments = jest.fn(
    async (filter: Filter = {}) =>
      [...parks.values()].filter((park) => matches(park, filter)).length,
  );
  const findOne = jest.fn(async () => null);
  const aggregate = jest.fn(async () => {
    throw new Error(
      'fakeParkCollection runs no aggregations; use a MongoDB memory server',
    );
  });
  const estimatedDocumentCount = jest.fn(async () => parks.size);
  const bulkWrite = jest.fn(async (operations: UpsertOp[]) => {
    for (const { updateOne } of operations) {
      parks.set(updateOne.filter.parkId, {
        ...updateOne.update.$set,
        parkId: updateOne.filter.parkId,
      });
    }
    return {};
  });

  return {
    find,
    countDocuments,
    estimatedDocumentCount,
    bulkWrite,
    model: {
      find,
      findOne,
      countDocuments,
      estimatedDocumentCount,
      bulkWrite,
      aggregate,
    } as unknown as Pick<
      typeof Park,
      | 'find'
      | 'findOne'
      | 'countDocuments'
      | 'estimatedDocumentCount'
      | 'bulkWrite'
      | 'aggregate'
    >,
  };
};

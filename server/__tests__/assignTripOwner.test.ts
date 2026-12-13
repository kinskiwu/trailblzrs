import { jest } from '@jest/globals';
import type { SessionUser } from '../src/auth.js';
import type { Trip } from '../src/models/tripModel.js';
import type { ParksService } from '../src/services/parksService.js';
import { assignTripOwner } from '../src/commands/tripOwnerAssignment.js';

const owner: SessionUser = { userId: 'u1', name: 'Ana Wu' };

const tripStartingAt = (tripId: string, parkIds: string[]) => ({
  tripId,
  tripDetails: [{ parkDetails: parkIds.map((parkId) => ({ parkId })) }],
});

const buildDeps = (unowned: unknown[]) => {
  const query = {
    lean: jest.fn<() => Promise<unknown>>().mockResolvedValue(unowned),
  };
  const find = jest.fn(() => query);
  const updateOne = jest.fn<() => Promise<unknown>>().mockResolvedValue({});
  const getParksByIds = jest.fn<ParksService['getParksByIds']>(
    async (ids) =>
      ids.map((parkId) => ({
        parkId,
        image: `https://img/${parkId}.jpg`,
      })) as never,
  );
  return {
    find,
    updateOne,
    getParksByIds,
    deps: {
      tripModel: { find, updateOne } as unknown as Pick<
        typeof Trip,
        'find' | 'updateOne'
      >,
      parksService: { getParksByIds },
    },
  };
};

describe('assignTripOwner', () => {
  test('sets owner, owner name and cover image on trips without an owner', async () => {
    const { deps, find, updateOne, getParksByIds } = buildDeps([
      tripStartingAt('t1', ['a', 'b']),
      tripStartingAt('t2', []),
    ]);

    const assigned = await assignTripOwner(deps, owner);

    expect(assigned).toBe(2);
    expect(find).toHaveBeenCalledWith(
      { ownerId: null },
      'tripId tripDetails.parkDetails.parkId',
    );
    expect(getParksByIds).toHaveBeenCalledTimes(1);
    expect(getParksByIds).toHaveBeenCalledWith(['a']);
    expect(updateOne).toHaveBeenCalledWith(
      { tripId: 't1', ownerId: null },
      {
        $set: {
          ownerId: 'u1',
          ownerName: 'Ana Wu',
          coverImage: 'https://img/a.jpg',
        },
      },
      expect.anything(),
    );
    expect(updateOne).toHaveBeenCalledWith(
      { tripId: 't2', ownerId: null },
      { $set: { ownerId: 'u1', ownerName: 'Ana Wu' } },
      expect.anything(),
    );
  });

  test('leaves updatedAt alone so claimed trips keep their place in My trips', async () => {
    const { deps, updateOne } = buildDeps([tripStartingAt('t1', ['a'])]);

    await assignTripOwner(deps, owner);

    expect(updateOne).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { timestamps: false },
    );
  });

  test('assigns nothing and looks up no parks when every trip has an owner', async () => {
    const { deps, updateOne, getParksByIds } = buildDeps([]);

    expect(await assignTripOwner(deps, owner)).toBe(0);
    expect(updateOne).not.toHaveBeenCalled();
    expect(getParksByIds).not.toHaveBeenCalled();
  });
});

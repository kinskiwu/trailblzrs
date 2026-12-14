import { Trip } from '../src/models/tripModel.js';
import { purgeDeletedTrips } from '../src/commands/purgeDeletedTrips.js';
import { runUserCommand } from './runUserCommand.js';

await runUserCommand(async () => {
  const purged = await purgeDeletedTrips({ tripModel: Trip }, Date.now());
  console.log(`Purged ${purged} deleted trips`);
});

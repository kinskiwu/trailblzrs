import axios from 'axios';
import { parseArgs } from 'node:util';
import { Park } from '../src/models/parkModel.js';
import { Trip } from '../src/models/tripModel.js';
import { ParksService } from '../src/services/parksService.js';
import { assignTripOwner } from '../src/commands/tripOwnerAssignment.js';
import { runUserCommand } from './runUserCommand.js';

const { values } = parseArgs({ options: { email: { type: 'string' } } });

await runUserCommand(async ({ internalAdapter }, config) => {
  if (!values.email) {
    throw new Error('Usage: npm run trips:assign-owner -- --email <email>');
  }
  const email = values.email.trim().toLowerCase();
  const found = await internalAdapter.findUserByEmail(email);
  if (!found) throw new Error(`No user with email ${email}`);

  const assigned = await assignTripOwner(
    {
      tripModel: Trip,
      parksService: new ParksService(axios, config.npsApiKey, Park, Date.now),
    },
    { userId: found.user.id, name: found.user.name },
  );
  console.log(`Assigned ${assigned} trips to ${email}`);
});

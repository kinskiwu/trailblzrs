import { DEV_USER_EMAIL, seedDevUser } from '../src/commands/userCommands.js';
import { runUserCommand } from './runUserCommand.js';

await runUserCommand(async (context, config) => {
  await seedDevUser(context, {
    isProduction: config.isProduction,
    password: config.devUserPassword,
  });
  console.log(`Dev user ${DEV_USER_EMAIL} is ready`);
});

import { parseArgs } from 'node:util';
import { resetPassword } from '../src/commands/userCommands.js';
import { promptNewPassword, runUserCommand } from './runUserCommand.js';

const { values } = parseArgs({ options: { email: { type: 'string' } } });

await runUserCommand(async (context) => {
  if (!values.email) {
    throw new Error('Usage: npm run users:reset-password -- --email <email>');
  }
  await resetPassword(context, {
    email: values.email,
    password: await promptNewPassword(),
  });
  console.log(`Reset the password of ${values.email}`);
});

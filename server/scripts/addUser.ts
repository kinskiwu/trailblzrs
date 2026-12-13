import { parseArgs } from 'node:util';
import { addUser } from '../src/commands/userCommands.js';
import { promptNewPassword, runUserCommand } from './runUserCommand.js';

const { values } = parseArgs({
  options: { email: { type: 'string' }, name: { type: 'string' } },
});

await runUserCommand(async (context) => {
  if (!values.email || !values.name) {
    throw new Error(
      'Usage: npm run users:add -- --email <email> --name <name>',
    );
  }
  await addUser(context, {
    email: values.email,
    name: values.name,
    password: await promptNewPassword(),
  });
  console.log(`Added ${values.email}`);
});

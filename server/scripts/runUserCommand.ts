import dotenv from 'dotenv';
import mongoose from 'mongoose';
import password from '@inquirer/password';
import { createAuth } from '../src/auth.js';
import { loadConfig, type Config } from '../src/config/loadConfig.js';
import type { UserAdminContext } from '../src/commands/userCommands.js';
import { errorMessage } from '../src/utils/errorResponses.js';

export const promptNewPassword = async (): Promise<string> => {
  const first = await password({ message: 'Password', mask: false });
  const second = await password({ message: 'Repeat password', mask: false });
  if (first !== second) throw new Error('The passwords do not match');
  return first;
};

/** Builds the real auth over Mongo, runs one command, and always disconnects. */
export const runUserCommand = async (
  command: (context: UserAdminContext, config: Config) => Promise<void>,
): Promise<void> => {
  dotenv.config();
  try {
    const config = loadConfig(process.env);
    await mongoose.connect(config.mongodbUri);
    const auth = createAuth({
      db: mongoose.connection.getClient().db(),
      secret: config.betterAuthSecret,
      baseUrl: config.betterAuthUrl,
      trustedOrigins: [],
    });
    await command(await auth.$context, config);
  } catch (error) {
    console.error(errorMessage(error));
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

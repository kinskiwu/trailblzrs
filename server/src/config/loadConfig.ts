const DEFAULT_PORT = 3000;
const MAX_PORT = 65535;
const REQUIRED_VARIABLES = [
  'MONGODB_URI',
  'NPS_API_KEY',
  'BETTER_AUTH_SECRET',
  'BETTER_AUTH_URL',
] as const;

export interface Config {
  mongodbUri: string;
  npsApiKey: string;
  betterAuthSecret: string;
  betterAuthUrl: string;
  devUserPassword?: string;
  googleMapsServerKey?: string;
  clientOrigin?: string;
  port: number;
  isProduction: boolean;
}

export class ConfigError extends Error {
  constructor(public readonly missing: string[]) {
    super(`Missing environment variables: ${missing.join(', ')}`);
    this.name = 'ConfigError';
  }
}

const parsePort = (value: string | undefined): number => {
  if (!value) return DEFAULT_PORT;
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > MAX_PORT) {
    throw new Error(`PORT must be an integer from 1 to ${MAX_PORT}`);
  }
  return port;
};

export function loadConfig(
  givenEnv: Record<string, string | undefined>,
): Config {
  // Render sets RENDER_EXTERNAL_URL to the service's public URL.
  const env: Record<string, string | undefined> = {
    ...givenEnv,
    BETTER_AUTH_URL: givenEnv.BETTER_AUTH_URL || givenEnv.RENDER_EXTERNAL_URL,
  };
  const missing = REQUIRED_VARIABLES.filter((name) => !env[name]);
  if (missing.length > 0) throw new ConfigError(missing);

  return {
    mongodbUri: env.MONGODB_URI!,
    npsApiKey: env.NPS_API_KEY!,
    betterAuthSecret: env.BETTER_AUTH_SECRET!,
    betterAuthUrl: env.BETTER_AUTH_URL!,
    devUserPassword: env.DEV_USER_PASSWORD || undefined,
    googleMapsServerKey: env.GOOGLE_MAPS_SERVER_KEY || undefined,
    clientOrigin: env.CLIENT_ORIGIN || undefined,
    port: parsePort(env.PORT),
    isProduction: env.NODE_ENV === 'production',
  };
}

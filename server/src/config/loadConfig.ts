export const DEFAULT_OSRM_URL = 'https://router.project-osrm.org';
const DEFAULT_PORT = 3000;
const REQUIRED_VARIABLES = ['MONGODB_URI', 'NPS_API_KEY'] as const;

export interface Config {
  mongodbUri: string;
  npsApiKey: string;
  geoapifyApiKey?: string;
  osrmUrl: string;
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

export function loadConfig(env: Record<string, string | undefined>): Config {
  const missing = REQUIRED_VARIABLES.filter((name) => !env[name]);
  if (missing.length > 0) throw new ConfigError(missing);

  return {
    mongodbUri: env.MONGODB_URI!,
    npsApiKey: env.NPS_API_KEY!,
    geoapifyApiKey: env.GEOAPIFY_API_KEY || undefined,
    osrmUrl: env.OSRM_URL || DEFAULT_OSRM_URL,
    clientOrigin: env.CLIENT_ORIGIN || undefined,
    port: Number(env.PORT) || DEFAULT_PORT,
    isProduction: env.NODE_ENV === 'production',
  };
}

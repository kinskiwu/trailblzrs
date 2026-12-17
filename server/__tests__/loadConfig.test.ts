import { ConfigError, loadConfig } from '../src/config/loadConfig.js';

const required = {
  MONGODB_URI: 'm',
  NPS_API_KEY: 'k',
  BETTER_AUTH_SECRET: 's',
  BETTER_AUTH_URL: 'http://localhost:3000',
};

describe('loadConfig', () => {
  test('names every missing variable without echoing any value', () => {
    expect.assertions(3);
    try {
      loadConfig({});
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).missing).toEqual([
        'MONGODB_URI',
        'NPS_API_KEY',
        'BETTER_AUTH_SECRET',
        'BETTER_AUTH_URL',
      ]);
      expect((error as ConfigError).message).toBe(
        'Missing environment variables: MONGODB_URI, NPS_API_KEY, BETTER_AUTH_SECRET, BETTER_AUTH_URL',
      );
    }
  });

  test('does not leak values of present variables when another is missing', () => {
    expect.assertions(1);
    try {
      loadConfig({ BETTER_AUTH_SECRET: 'super-secret-key' });
    } catch (error) {
      expect((error as ConfigError).message).not.toContain('super-secret-key');
    }
  });

  test('applies defaults for port and production flag', () => {
    expect(loadConfig(required)).toMatchObject({
      mongodbUri: 'm',
      npsApiKey: 'k',
      betterAuthSecret: 's',
      betterAuthUrl: 'http://localhost:3000',
      port: 3000,
      isProduction: false,
    });
  });

  test('reads optional values and the production flag', () => {
    expect(
      loadConfig({
        ...required,
        PORT: '8080',
        NODE_ENV: 'production',
        GOOGLE_MAPS_SERVER_KEY: 'gm',
        CLIENT_ORIGIN: 'https://app.example',
        DEV_USER_PASSWORD: 'dev-password',
      }),
    ).toEqual({
      mongodbUri: 'm',
      npsApiKey: 'k',
      betterAuthSecret: 's',
      betterAuthUrl: 'http://localhost:3000',
      devUserPassword: 'dev-password',
      googleMapsServerKey: 'gm',
      clientOrigin: 'https://app.example',
      port: 8080,
      isProduction: true,
    });
  });

  test.each([
    [undefined, 'https://trailblzrs.onrender.com'],
    ['', 'https://trailblzrs.onrender.com'],
    ['https://trips.example', 'https://trips.example'],
  ])(
    'with BETTER_AUTH_URL=%s on Render, uses %s',
    (betterAuthUrl, expected) => {
      const config = loadConfig({
        ...required,
        BETTER_AUTH_URL: betterAuthUrl,
        RENDER_EXTERNAL_URL: 'https://trailblzrs.onrender.com',
      });

      expect(config.betterAuthUrl).toBe(expected);
    },
  );

  test('reads the Google Maps server key', () => {
    expect(
      loadConfig({ ...required, GOOGLE_MAPS_SERVER_KEY: 'g' })
        .googleMapsServerKey,
    ).toBe('g');
  });

  test('leaves the Google Maps server key undefined when it is not set', () => {
    const config = loadConfig(required);

    expect(config).toHaveProperty('googleMapsServerKey', undefined);
    expect(Object.keys(config).sort()).toEqual([
      'betterAuthSecret',
      'betterAuthUrl',
      'clientOrigin',
      'devUserPassword',
      'googleMapsServerKey',
      'isProduction',
      'mongodbUri',
      'npsApiKey',
      'port',
    ]);
  });

  test.each(['80a80', '0', '-1', '1.5', '65536', '1e3', '0x50', '+80', ' 80 '])(
    'rejects PORT=%s instead of falling back to the default',
    (port) => {
      expect(() => loadConfig({ ...required, PORT: port })).toThrow(
        'PORT must be an integer from 1 to 65535',
      );
    },
  );

  test('treats an empty PORT as unset', () => {
    expect(loadConfig({ ...required, PORT: '' }).port).toBe(3000);
  });
});

import { ConfigError, loadConfig } from '../src/config/loadConfig.js';

const required = { MONGODB_URI: 'm', NPS_API_KEY: 'k' };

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
      ]);
      expect((error as ConfigError).message).toBe(
        'Missing environment variables: MONGODB_URI, NPS_API_KEY',
      );
    }
  });

  test('does not leak values of present variables when another is missing', () => {
    expect.assertions(1);
    try {
      loadConfig({ NPS_API_KEY: 'super-secret-key' });
    } catch (error) {
      expect((error as ConfigError).message).not.toContain('super-secret-key');
    }
  });

  test('applies defaults for port and production flag', () => {
    expect(loadConfig(required)).toMatchObject({
      mongodbUri: 'm',
      npsApiKey: 'k',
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
        GEOAPIFY_API_KEY: 'g',
        GOOGLE_MAPS_SERVER_KEY: 'gm',
        CLIENT_ORIGIN: 'https://app.example',
      }),
    ).toEqual({
      mongodbUri: 'm',
      npsApiKey: 'k',
      geoapifyApiKey: 'g',
      googleMapsServerKey: 'gm',
      clientOrigin: 'https://app.example',
      port: 8080,
      isProduction: true,
    });
  });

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
      'clientOrigin',
      'geoapifyApiKey',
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

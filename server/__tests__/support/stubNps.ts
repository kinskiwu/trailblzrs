import { jest } from '@jest/globals';
import type axios from 'axios';

interface NpsSource {
  rows: unknown[];
  /** How many rows the stub returns per page, whatever `limit` asks for. */
  pageSize: number;
  /** The `start` offset at which the request fails. */
  failAtStart?: number;
}

type GetConfig = {
  params?: { start?: number };
  headers?: Record<string, string>;
};

/**
 * Stubs the NPS list endpoints at the HTTP edge: pages by `start`, answers the
 * `{ total, limit, start, data }` envelope, and fails like axios, with the
 * request headers (and so the API key) on the error's `config`.
 */
export const stubNps = (sources: Record<string, NpsSource>) => {
  const get = jest.fn<(url: string, config?: GetConfig) => Promise<unknown>>(
    async (url, config) => {
      const source = sources[url];
      if (!source) throw new Error(`stubNps: unexpected request to ${url}`);
      const start = Number(config?.params?.start ?? 0);
      if (source.failAtStart === start) {
        throw Object.assign(new Error('Request failed with status code 429'), {
          config: { url, headers: config?.headers },
        });
      }
      return {
        data: {
          total: String(source.rows.length),
          limit: String(source.pageSize),
          start: String(start),
          data: source.rows.slice(start, start + source.pageSize),
        },
      };
    },
  );
  return { get, client: { get } as unknown as Pick<typeof axios, 'get'> };
};

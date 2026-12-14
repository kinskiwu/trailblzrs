import type axios from 'axios';
import { UpstreamUnavailableError } from '../errors.js';
import { UPSTREAM_TIMEOUT_MS } from './upstream.js';

interface NpsPage<Row> {
  data?: Row[];
  total?: string;
}

const fetchPage = async <Row>(
  http: Pick<typeof axios, 'get'>,
  apiKey: string,
  url: string,
  params: Record<string, unknown>,
) => {
  try {
    const { data } = await http.get<NpsPage<Row>>(url, {
      params,
      headers: { 'X-Api-Key': apiKey },
      timeout: UPSTREAM_TIMEOUT_MS,
    });
    const total = Number(data?.total);
    if (!Array.isArray(data?.data) || !Number.isFinite(total)) {
      throw new Error('malformed NPS page');
    }
    return { rows: data.data, total };
  } catch {
    // An axios error carries the request headers, so none of it may reach a log.
    throw new UpstreamUnavailableError('NPS');
  }
};

/**
 * Walks an NPS list endpoint with `start` until `total`, handing each page to
 * `onPage`. An incomplete walk throws, so callers write only complete sources.
 * @throws UpstreamUnavailableError, carrying no key, when a page fails or comes back short
 */
export const fetchNpsPages = async <Row>(
  http: Pick<typeof axios, 'get'>,
  apiKey: string,
  url: string,
  params: Record<string, unknown>,
  onPage: (rows: Row[]) => void | Promise<void>,
): Promise<void> => {
  let start = 0;
  for (;;) {
    const { rows, total } = await fetchPage<Row>(http, apiKey, url, {
      ...params,
      start,
    });
    await onPage(rows);
    start += rows.length;
    if (start >= total) return;
    if (rows.length === 0) throw new UpstreamUnavailableError('NPS');
  }
};

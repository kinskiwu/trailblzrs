import { loadFailureKind } from '../src/lib/loadFailureKind';

const axiosFailure = (response?: { status: number }) =>
  Object.assign(new Error('failed'), { isAxiosError: true, response });

describe('loadFailureKind', () => {
  test.each([
    ['a request with no response', axiosFailure(), true, 'offline'],
    [
      'any error while the browser is offline',
      new Error('boom'),
      false,
      'offline',
    ],
    ['a 500', axiosFailure({ status: 500 }), true, 'server'],
    ['a 503', axiosFailure({ status: 503 }), true, 'server'],
    ['a 404', axiosFailure({ status: 404 }), true, 'unknown'],
    ['a plain error', new Error('boom'), true, 'unknown'],
  ])('reads %s as %s', (_label, error, online, kind) => {
    expect(loadFailureKind(error, online)).toBe(kind);
  });
});

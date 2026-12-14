import { httpStatusOf } from '../src/lib/httpStatusOf';

const axiosFailure = (response?: { status: number }) =>
  Object.assign(new Error('failed'), { isAxiosError: true, response });

describe('httpStatusOf', () => {
  test.each([
    ['a 404 response', axiosFailure({ status: 404 }), 404],
    ['a 410 response', axiosFailure({ status: 410 }), 410],
    ['no response', axiosFailure(), undefined],
    ['a plain error', new Error('boom'), undefined],
    ['null', null, undefined],
    ['a string', 'boom', undefined],
  ])('reads the status of %s', (_label, error, status) => {
    expect(httpStatusOf(error)).toBe(status);
  });
});

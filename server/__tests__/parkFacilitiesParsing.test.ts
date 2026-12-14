import { isTrustedBookingUrl } from '../src/services/parkFacilitiesParsing.js';

describe('isTrustedBookingUrl', () => {
  test.each<[unknown, boolean]>([
    ['https://www.nps.gov/places/zion-lodge.htm', true],
    ['https://www.recreation.gov/camping/campgrounds/232445', true],
    ['javascript:alert(1)', false],
    ['http://www.nps.gov/places/zion-lodge.htm', false],
    ['https://www.nps.gov.evil.example/places', false],
    ['https://evil.example/www.nps.gov', false],
    ['https://www.nps.gov@evil.example/', false],
    ['https://user:secret@www.nps.gov/places', false],
    ['https://nps.gov/places', false],
    ['https://www.nps.gov:8443/places', false],
    ['//www.nps.gov/places', false],
    ['/places/zion-lodge.htm', false],
    ['', false],
    [undefined, false],
    [42, false],
  ])('%p is trusted: %s', (url, trusted) => {
    expect(isTrustedBookingUrl(url)).toBe(trusted);
  });
});

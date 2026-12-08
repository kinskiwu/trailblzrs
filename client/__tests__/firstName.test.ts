import { firstName } from '../src/lib/firstName';

describe('firstName', () => {
  test.each([
    ['Ana Wu', 'Ana'],
    ['  Ana   Wu ', 'Ana'],
    ['Ana', 'Ana'],
    ['  ', ''],
    ['', ''],
  ])('firstName(%j) is %j', (name, expected) => {
    expect(firstName(name)).toBe(expected);
  });
});

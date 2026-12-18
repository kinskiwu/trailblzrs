import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(
  join(process.cwd(), 'src/components/AccountSheet.module.css'),
  'utf8',
);

describe('account button styles', () => {
  test('the avatar button draws no ring on hover', () => {
    expect(css).not.toMatch(/\.button:hover/);
    expect(css).not.toMatch(/box-shadow/);
  });
});

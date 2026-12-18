import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(
  join(process.cwd(), 'src/components/AccountSheet.module.css'),
  'utf8',
);
const buttonDeclarations = [...css.matchAll(/\.button[^{]*\{([^}]*)\}/g)]
  .map(([, declarations]) => declarations)
  .join('\n');

describe('account button styles', () => {
  test('the avatar button sets no ring, so only the global focus-visible outline shows', () => {
    expect(buttonDeclarations).not.toMatch(/box-shadow|outline|border(?!-)/);
  });
});

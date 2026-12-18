import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(
  join(process.cwd(), 'src/components/ScrollJumpButtons.module.css'),
  'utf8',
);
const declarationsOf = (selector: string) =>
  css.match(new RegExp(`${selector}\\s*(?:,[^{]*)?\\{([^}]*)\\}`))?.[1] ?? '';

describe('scroll jump button styles', () => {
  test('the hit area stays 44 px while the visible disc is 36 px or smaller', () => {
    expect(declarationsOf('\\.button')).toMatch(/width: 44px/);
    expect(declarationsOf('\\.button')).toMatch(/height: 44px/);
    expect(declarationsOf('\\.button::before')).toMatch(/inset: 4px/);
  });

  test('buttons rest translucent and return to full contrast on hover and focus', () => {
    expect(declarationsOf('\\.button svg')).toMatch(/opacity: 0\.\d+/);
    expect(declarationsOf('\\.button:hover svg')).toMatch(/opacity: 1/);
    expect(declarationsOf('\\.button:focus-visible svg')).toMatch(/opacity: 1/);
  });
});

import { readFileSync } from 'node:fs';

export function loadFixture<T>(name: string): T {
  return JSON.parse(
    readFileSync(new URL(`./${name}`, import.meta.url), 'utf8'),
  ) as T;
}

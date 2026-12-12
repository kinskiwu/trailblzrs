# Share link fallback (#56)

## Change

- `client/src/lib/shareTrip.ts` tries each way in order: `share`, then `clipboard.writeText`, then a manual copy. A cancelled share (`AbortError`) stops with no notice. Its result is `undefined`, `{ kind: 'copied' }` or `{ kind: 'manual', url }`.
- `ShareTarget.clipboard` becomes optional, since browsers leave `navigator.clipboard` undefined outside a secure context.
- `client/src/components/ExportMenu.tsx` exports `ShareNotice`, a component with an always-present `role='status'` region for "Link copied" and a labelled read-only URL field for the manual case. The field takes focus and selects its text.
- `client/src/pages/Itinerary.tsx` renders `ShareNotice` in place of its own share paragraph; wiring only.
- "Couldn't share the trip link." goes away, since every failure now ends at the URL field.

## Tests

`client/__tests__/ExportMenu.test.tsx`: one `test.each` over share, clipboard, refused clipboard, share failure and neither, plus the cancel case. The old share-error test goes.

## Screenshots

Headless Chrome on port 9363, 390 and 1280 px, the Share trip sheet after Share link, before on `origin/main` and after on the branch, under `docs/screenshots/56/`.

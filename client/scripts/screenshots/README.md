# Screenshot harness

Takes the PR screenshots at 390 and 1280 px, in light and dark, with headless Chrome.
The app runs against fixture data, so no server or database is needed.

## Use

Start the client, then shoot a page:

```bash
cd client && npm run dev -- --port 5173
```

```bash
node client/scripts/screenshots/shoot.mjs http://localhost:5173 /trips docs/screenshots/<issue> after
```

The last argument after the prefix is a CSS selector that marks the page as ready. It defaults to `h2`.
Take the before shots from a worktree of `origin/main`, with its own dev server and the same fixtures.

## Fixtures

`fixtures.mjs` answers every `/api/` request. The sample user is Maki. Parks carry real NPS image URLs, so photos show in the shots.

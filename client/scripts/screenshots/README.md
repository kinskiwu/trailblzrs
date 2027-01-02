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

## README images

`readme.mjs` retakes the three `docs/design/images/readme-*.webp` files. With the client started as above:

```bash
node client/scripts/screenshots/readme.mjs http://localhost:5173 /tmp/readme-shots
```

Park text and photos come from the NPS API, and `readme-fixtures.mjs` mocks the rest.

The two map shots need the map settings in [the setup guide](../../../docs/setup.md), and the browser key must allow the address. Each map shot is one billed map load.

To retake some screens, name them after the directory, such as `explore sheet`. The other screens are read from the directory.

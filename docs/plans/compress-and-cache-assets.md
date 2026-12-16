# Compress responses and cache hashed assets (#300)

1. Write three failing tests in `server/__tests__/app.integration.ts`: gzip on `Accept-Encoding: gzip`, immutable header on `/assets/*`, no `immutable` on `index.html` and `sw.js`.
2. Add `compression` to `server/package.json`, with `@types/compression`, and use it in `server/src/app.ts` before the routes.
3. Serve `clientDist/assets` with `maxAge: '1y'` and `immutable` ahead of the general static handler. Keep the 404 for missing `/assets/*`.
4. Build the client, serve it with the real server, and record sizes and headers before and after.
5. Delete this plan in the last commit.

# Plan: deploy to Render (#326)

1. Write a failing `loadConfig` test: with `BETTER_AUTH_URL` unset, `betterAuthUrl` falls back to `RENDER_EXTERNAL_URL`. Then make it pass.
2. Add `render.yaml`: one free Node web service on `main`, `autoDeployTrigger: commit`, `healthCheckPath: /api/health`, Node 26, and the env vars from `server/env.example`.
3. Write `docs/decisions/2026-12-16-deploy-to-render.md`: why `commit` and not `checksPass` or a deploy hook.
4. Add the "Deploy to Render" button and forker steps to the README, and note the fallback in `docs/setup.md` and `server/env.example`.
5. Run lint, and the client and server tests and typecheck.

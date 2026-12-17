# Decision: deploy to Render on every commit to main

Date: 2026-12-16. Decided by: repo owner (Render and Atlas); the deploy trigger follows from the repo's CI.

Trailblzrs runs as one free Render web service, defined in [`render.yaml`](../../render.yaml), with its data in a MongoDB Atlas free cluster. Render has no MongoDB, so Atlas holds the data.

## How a deploy happens

- Render watches `main` and deploys each new commit (`autoDeployTrigger: commit`).
- A pull request reaches `main` only after its required checks pass. The checks run on a merge with `main` as it was then. The ruleset does not require an up-to-date branch, so `main` can get an untested combination.
- Render waits for `/api/health` to answer before it swaps the new build in. A build that fails to start leaves the old one live.
- A commit with `[skip render]` in its message does not deploy, which suits docs-only changes.

## Rejected

- **`autoDeployTrigger: checksPass`.** Render skips a commit that has no checks. Rebase merges give `main` new commits. Today only the integration tests run on them, and only for `client/` and `server/` changes. The agent-safeguards conventions keep workflows on `pull_request`, and PR 330 removes that push workflow. After that, `main` commits carry no checks, so Render would never deploy.
- **A GitHub Actions job that calls a Render deploy hook.** It needs a repository secret and a workflow that runs on `push`. The agent-safeguards conventions keep workflows on `pull_request`.

Because every commit on `main` deploys, the checks a pull request must pass are the deploy gate. They should include the tests, the typechecks and the build.

## Configuration

- **Node.** `NODE_VERSION` is 26, the version CI tests with.
- **Auth URL.** The server uses `BETTER_AUTH_URL` when set and Render's `RENDER_EXTERNAL_URL` otherwise. A deploy on an `onrender.com` address needs no auth URL; a custom domain sets `BETTER_AUTH_URL`.
- **Secrets.** Render generates `BETTER_AUTH_SECRET`. The Blueprint asks for the other keys once, at creation, and stores none of them in the repo.
- **Proxy.** The app sets no Express `trust proxy`, because no code reads `req.ip`, `req.secure` or `req.protocol`. The app's own rate limits key on the signed-in user, not the IP. Better Auth's own limits, sign-in among them, key on a single-address `X-Forwarded-For`. Render does not document that header's format. If Better Auth logs that it "could not determine a client IP", each auth path shares one limit across all users. Better Auth marks cookies `Secure` because the auth URL is `https`.
- **Atlas network access.** Free Render services have no fixed outbound IP, so the Atlas access list allows `0.0.0.0/0`. The database user's strong password is the guard.

## Forks

The Deploy to Render button in the README deploys a copy from a repository's `main`. A copy made from this repository redeploys whenever this repository's `main` changes. Forkers deploy their own fork so that they control their updates.

## Limits of the free plan

A free service sleeps after 15 minutes without traffic and takes about a minute to wake. A workspace gets 750 free instance hours a month.

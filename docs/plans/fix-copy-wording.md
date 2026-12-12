# Home link, sign-in failures and Start field (#71)

## Change

- `client/src/pages/NotFound.tsx`: the link reads "Back to Home", after the Home tab in `TabBar.tsx`.
- `client/src/pages/SignIn.tsx`: one table maps the HTTP status to the message. Better Auth answers a wrong password and an unknown email alike with 401 `INVALID_EMAIL_OR_PASSWORD`, so 401 shows "That email and password don't match." In production its rate limiter allows 3 sign-ins per 10 s and answers 429, which says to wait. Any other failure keeps "Couldn't sign in. Try again in a moment."
- `client/src/components/StartPointPicker.tsx`: the input sets `autoCorrect="off"`, `autoCapitalize="words"` and `spellCheck={false}`, and keeps `autoComplete="off"`.

## Tests

- `client/__tests__/AuthGate.integration.tsx`: the wrong-password test becomes one `test.each` over 401, 429 and 503; a new test opens an unknown path and follows "Back to Home" to `/`.
- `client/__tests__/StartPointPicker.integration.tsx`: the first test also checks the input's attributes.

## Screenshots

Headless Chrome on port 9375, 390 and 1280 px, the 404 page and the wrong-password message, before on `origin/main` (5173) and after on the branch, under `docs/screenshots/71/`.

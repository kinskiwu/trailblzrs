# Delete dead code (#145)

Delete each item only after grep, typecheck and tests show nothing uses it.

1. Delete `client/src/pages/Home.tsx`.
2. Delete `IconSun`, `IconDrop`, `IconWind`, `IconRain` and `IconNavigate` from `client/src/components/icons.tsx`.
3. Delete the `ApiResponse` type from `server/src/types.ts`.
4. Delete the `console.log` in `client/__tests__/setup.ts`.
5. Narrow `ParksApi`'s HTTP client to `Pick<typeof axios, 'get'>` and drop `post` and `put` from its test stub.

`uuid` stays: `geocodeController.ts` and `tripsService.ts` import it.

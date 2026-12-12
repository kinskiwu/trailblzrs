# State filter and card state label (#70)

## Findings

- The catalog stores `states` as an array, so `{ states: 'CA' }` already matches membership.
- The catalog uses 56 codes: the 50 states, DC, AS, GU, MP, PR and VI.
- Cards show `state`, the address state; trails filed under CA show "NM".

## Steps

1. Add a server integration test on in-memory MongoDB: a multi-state trail and a DC park.
2. Add a client test that the filter offers DC and the territories; extend `STATES`.
3. Add `states` to the client `Park` type and a test that cards list every state.
4. Label cards from `states` in `ParksList.tsx`.
5. Take before and after screenshots, then open the PR.

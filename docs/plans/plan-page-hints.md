# Plan page hints (#45)

## Steps

1. In `client/__tests__/Plan.integration.tsx`, add a parametrized test: each disabled reason and each bad MPG or gas price value gives the control an accessible description.
2. Add a test where the gas price lookup fails: the estimate asks for a gas price, then uses the typed one.
3. In `client/src/pages/Plan.tsx`, derive the first blocking reason from an ordered table and show it in the dock, linked with `aria-describedby`.
4. Show an inline message under the specs when a typed MPG or gas price is not above 0.
5. Treat a missing or non-positive gas price as no price: an empty field and a prompt in the fuel estimate.

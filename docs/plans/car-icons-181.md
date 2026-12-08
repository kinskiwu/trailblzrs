# Car icons (#181)

1. Test first: every `BodyType` has an icon file on the shared 24px grid, each distinct, none with gradients; `CarImage` renders an image per type and falls back to sedan.
2. Vendor MDI 7.4.47 icons (Apache-2.0) from the `@mdi/svg` npm package: coupe `car-sports`, hatchback `car-hatchback`, sedan `car-side`, pickup `car-pickup`, wagon `car-estate`, van `van-utility`.
3. Derive the two types MDI lacks (minivan, suv) from MDI's wheel and body geometry.
4. Add the MDI license text beside the assets.
5. Lint, tests, typecheck, before and after screenshots at 390 and 1280 px.

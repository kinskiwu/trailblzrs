# Status bar colour and update banner (#67)

## Steps

1. Add `theme-color` meta tags to `client/index.html` for light (`#f6f6f3`) and dark (`#0e100f`), the `--bg` tokens.
2. Keep the manifest colours in `client/vite.config.ts` on the light `--bg`.
3. Test first in `client/__tests__/UpdatePrompt.test.tsx`, mocking `virtual:pwa-register/react`: the banner shows, Reload calls `updateServiceWorker(true)`, and dismiss hides it.
4. Style `UpdatePrompt` as a fixed banner in `UpdatePrompt.module.css`, above `--bar-height` and `--dock-height`.
5. Capture before and after screenshots at 390 and 1280 px under `docs/screenshots/67/`.

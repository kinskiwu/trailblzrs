# Trailblzrs icon

These are the owner's own icon files, a green cat-eared van in a circle. Each is a 1254 × 1254 PNG, as supplied. Resize from these files for any new use, such as a mobile app icon.

## Files

| File | Background | Ring | Use it for |
| --- | --- | --- | --- |
| `trailblzrs_light.png` | Cream | Dark green | Home-screen, install and app-store icons; the maskable icon |
| `trailblzrs_dark.png` | Dark green | Cream | A dark install icon where a platform supports one |
| `trailblzrs_light_transparent.png` | None | Cream | Placing on dark surfaces, such as the dark-mode tab and Home logo |
| `trailblzrs_dark_transparent.png` | None | Dark green | Placing on light surfaces, such as the light-mode tab and Home logo |

The two transparent files are named for the colour of their ring, not for the mode they suit. The cream ring disappears on a light page, so the light-mode tab and Home logo use `trailblzrs_dark_transparent.png`.

## Where the app uses them

The app's copies are in `client/public/icons/`:

- `icon-192.png`, `icon-512.png` and `apple-touch-icon.png` come from `trailblzrs_light.png`.
- `icon-maskable-512.png` is `trailblzrs_light.png` scaled so the whole ring sits inside the 80% safe zone, on a cream background.
- `favicon-light-32.png` and `logo-light-96.png` come from `trailblzrs_dark_transparent.png`.
- `favicon-dark-32.png` and `logo-dark-96.png` come from `trailblzrs_light_transparent.png`.

The app copies were resized with `sips`. Before resizing, the artwork was snapped to its flat colours so edges stay sharp. Colours are unchanged.

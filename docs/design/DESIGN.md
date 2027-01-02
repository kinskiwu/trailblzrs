# Design system

Use a role token for color, and a shared component before you build a new one.

- [`client/src/styles/tokens.css`](../../client/src/styles/tokens.css) holds every token and its value.
- [`client/src/styles/base.css`](../../client/src/styles/base.css) sets the page defaults: type, links, tap targets and the focus ring.
- [Palette C](../decisions/2026-12-13-visual-direction-palette-c.md) records why the app looks this way.
- [Voice and states](voice-and-states.md) owns the wording of loading, empty and error states.

## Two layers of color

- **Palette tokens** name a color, such as `--palette-cobalt-500`. Only `tokens.css` reads them.
- **Role tokens** name a job, such as `--action`. Other files read these, never a palette token.

Dark mode gives the role tokens new values. A component that uses role tokens needs no dark rules of its own.

```css
.save {
  background: var(--action);
  color: var(--on-action);
}
```

Styles use the literal `white` for parts that stay white in both modes:

- text and icons on a photo
- map pin borders and cluster counts
- the fill of the round add and heart buttons
- the button labels in the trip tray and the park sheet

## Names

| Pattern             | Meaning                                   | Example               |
| ------------------- | ----------------------------------------- | --------------------- |
| `--<role>`          | A fill, line or edge                      | `--pick`              |
| `--on-<role>`       | Text or icons on that fill                | `--on-pick`           |
| `--<role>-text`     | The role as text on `--bg` or `--surface` | `--pick-text`         |
| `--<role>-soft`     | A pale fill for the role                  | `--action-soft`       |
| `--<role>-bg`       | A fill whose role needs the word          | `--selected-bg`       |
| `--on-<role>-muted` | Quieter text on that fill                 | `--on-selected-muted` |

Name a token for its job, not its color. `--landing-ground` is the only color role named for a page.

## Color roles

Pair each fill with its own `--on-*` token. `--alert-soft` has none, so pair it with `--alert-text`. The contrast tests cover those pairs.

| Role          | Tokens                                                  | Use for                                                     |
| ------------- | ------------------------------------------------------- | ----------------------------------------------------------- |
| Text          | `--primary-text`, `--secondary-text`, `--muted-text`    | Headings, body text and captions                            |
| Page          | `--bg`, `--surface`, `--line`                           | The page, cards on it, and borders                          |
| Track         | `--track`                                               | Slider tracks, segmented controls and skeletons             |
| Action        | `--action`, `--on-action`, `--action-text`              | Main buttons, the route line, links and the focus ring      |
| Strong action | `--action-strong`, `--on-action-strong`                 | Docked and sheet buttons, the add button, and a saved heart |
| Soft action   | `--action-soft`, `--on-action-soft`                     | Secondary buttons and short notes                           |
| Pick          | `--pick`, `--on-pick`, `--pick-text`                    | Parks the user has picked                                   |
| Highlight     | `--highlight`, `--on-highlight`                         | The current tab and the current trip                        |
| Alert         | `--alert`, `--alert-soft`, `--alert-text`               | Failures and deletes                                        |
| Inverse       | `--inverse-bg`, `--on-inverse`, `--on-inverse-muted`    | Dark bars and notices that stand out from the page          |
| Selected      | `--selected-bg`, `--on-selected`, `--on-selected-muted` | The chosen option in a group                                |
| Disabled      | `--disabled-bg`, `--on-disabled`                        | Solid buttons that are off                                  |
| Avatar        | `--avatar-0` to `--avatar-6`, each with `--on-avatar-*` | The user's initial                                          |
| Over photos   | `--scrim`, `--scrim-*`, `--glass`, `--glass-*`          | Shades and glass controls on a photo                        |
| Landing       | `--landing-ground`                                      | The top of the landing page                                 |

## Size, shape and motion

| Group   | Tokens                                                       | Use for                                                        |
| ------- | ------------------------------------------------------------ | -------------------------------------------------------------- |
| Spacing | `--space-1` to `--space-8`, `--gutter`                       | Gaps and padding, and the page's side margin                   |
| Corners | `--r-sm`, `--r-md`, `--r-lg`, `--r-pill`                     | Small blocks, cards and buttons, large cards and sheets, pills |
| Type    | `--text-*`, `--weight-*`, `--font`, `--tracking-title`       | Font size, weight, family and title spacing                    |
| Shadow  | `--shadow`, `--shadow-pin`, `--shadow-float`, `--shadow-van` | Cards, map pins, floating bars and the route van               |
| Layer   | `--layer-*`                                                  | Every `z-index`                                                |
| Motion  | `--motion-*`                                                 | Animation length                                               |
| Bars    | `--bar-*`, `--dock-*`, `--tray-height`, `--chip-height`      | Room for the tab bar, docked buttons and trip tray             |

The `--text-*` tokens set a size. Tokens that end in `-text` set a color.

## When to add a token

Use an existing role when its job matches, even if you want a slightly different color.

Add a role token when both are true:

- The job is new, and no row above describes it.
- The value must change in dark mode, or more than one file needs it.

Keep a one-off size in the component's own CSS Module.

## How to add a color token

1. **Reuse a palette color,** or add a `--palette-*` value to the first `:root` block in `tokens.css`.
2. **Declare the role** in the same block. Add an `--on-*` partner if text sits on it. Avoid the [blocked names](#what-the-checks-reject).
3. **Set the dark value** in both dark blocks: the `prefers-color-scheme` one and the `data-theme='dark'` one. Skip this step when the light value works in both modes.
4. **Add the pair** to `PAIRS` in [`client/__tests__/tokens.test.ts`](../../client/__tests__/tokens.test.ts). Text needs 4.5:1. A state color needs 3:1.
5. **Add a row** to the color table above.
6. **Run the checks:** `npm run lint` at the repo root, then `npm test` in `client/`.

## What the checks reject

Stylelint, set up in [`.stylelintrc.json`](../../.stylelintrc.json), rejects these in a CSS Module:

- a hex, `rgb()` or `hsl()` color
- a `--palette-*` token
- a token that neither `tokens.css` nor the module declares
- a `z-index` without a `--layer-*` token
- a `font-weight` without a `--weight-*` token
- a `prefers-color-scheme` rule

It also rejects blocked token names in every stylesheet, `tokens.css` included. Examples are `--ink`, `--muted`, `--dark` and `--accent-warm`. The `property-disallowed-list` rule holds the full pattern.

The token tests reject a listed pair with low contrast. They also reject dark blocks that differ from each other.

## Shared components

These components in [`client/src/components/`](../../client/src/components/) set the look. Use one before you style your own.

### Surfaces and navigation

| Component                                                | Use for                                                  |
| -------------------------------------------------------- | -------------------------------------------------------- |
| [`PhotoCard`](../../client/src/components/PhotoCard.tsx) | A park or trip shown as a photo with a title over it     |
| `GlassPill`, from the same file                          | A short label on a photo                                 |
| [`Sheet`](../../client/src/components/Sheet.tsx)         | A panel that rises on phones and centers on wide screens |
| [`TabBar`](../../client/src/components/TabBar.tsx)       | The main navigation                                      |
| [`TripTray`](../../client/src/components/TripTray.tsx)   | The docked bar of picked parks                           |

### Controls

| Component                                                    | Use for                                                     |
| ------------------------------------------------------------ | ----------------------------------------------------------- |
| [`AddButton`](../../client/src/components/AddButton.tsx)     | Picking a park, in orange once picked                       |
| [`HeartButton`](../../client/src/components/HeartButton.tsx) | Saving a park                                               |
| [`RadioGroup`](../../client/src/components/RadioGroup.tsx)   | One choice from a few options; the caller styles the labels |

### States

| Component                                                                     | Use for                                          |
| ----------------------------------------------------------------------------- | ------------------------------------------------ |
| [`LoadingSkeleton`](../../client/src/components/LoadingSkeleton.tsx)          | Content that is loading                          |
| [`EmptyState`](../../client/src/components/EmptyState.tsx)                    | A list with nothing in it, or a missing page     |
| [`ErrorNotice`](../../client/src/components/ErrorNotice.tsx)                  | Content that failed to load, with a retry button |
| [`OfflineNotice`](../../client/src/components/OfflineNotice.tsx)              | No connection, or a server that can't be reached |
| `MapUnavailable`, in [`MapCanvas`](../../client/src/components/MapCanvas.tsx) | A map that can't load                            |

### Art and icons

| Component                                                            | Use for                                             |
| -------------------------------------------------------------------- | --------------------------------------------------- |
| [`CatArt`](../../client/src/components/CatArt.tsx)                   | The cat crew, in empty and error states             |
| [`CatPortrait`](../../client/src/components/landing/CatPortrait.tsx) | A round picture of one cat, on the landing page     |
| [`icons`](../../client/src/components/icons.tsx)                     | Every line icon, in the color of the text around it |
| [`Avatar`](../../client/src/components/Avatar.tsx)                   | The signed-in user's initial                        |

# Text fields at 16px (#38)

iOS Safari zooms the page when a focused field is under 16px. Two text fields use `--text-body` (15px). Every other text field already uses `--text-input` (16px).

## Changes

- `client/src/components/ParksSearch.module.css`: the search `.input` uses `--text-input`.
- `client/src/pages/Plan.module.css`: `.spec input`, `.spec b` and `.price` use `--text-input`, so the three vehicle tiles keep one size.

## Out of scope

- The visually hidden radio in `RadioGroup` and the range slider inherit 15px. They open no keyboard, so iOS does not zoom on them.
- The viewport tag keeps pinch zoom: no `maximum-scale`, no `user-scalable=no`.

## Evidence

No unit test can see computed CSS. Headless Chrome measures each text field's computed font size at 390 and 1280 px before and after. iPhone Safari in the simulator confirms that focusing search and MPG does not zoom.

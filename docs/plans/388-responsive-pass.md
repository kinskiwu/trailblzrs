# Plan: responsive pass for the redesigned screens (#388)

The before set covers 12 screens at 360, 390, 430, 844×390, 768, 1280 and 1440 px, light and dark, against a stub API.
An automated audit found no sideways scroll, no target under 44 px and no axe contrast failure.
The problems are layout ones, ranked worst first.

## Problems

1. A landscape phone (844×390) keeps about 100 px of content. The tab bar, a dock and the Map button stack at the bottom, and the edit page shows almost nothing.
2. At 360 to 430 px the Sort select cuts the filter chips off mid-word.
3. The Map button sits over a row name on phones, and over the pager at 768 px with the tray open.
4. From 768 px, Explore and Saved rows stretch to 728 to 1160 px with empty middles.
5. With 6 parks a page, the pager peeks under the tab bar on the first phone screen.
6. At 768 px the tab bar, the docks and the trip cards span the full width.
7. At 360 px the edit page clips park names to one word beside three 44 px buttons.
8. Saved clips names to one line, while Explore wraps them to two.
9. Where the browser lifts fixed bars above the keyboard, the tab bar and the Done dock cover the edit page's inputs.

## Changes

- Short screens (height under 500 px): a 52 px tab bar in one line, 440 px wide; a 200 px trip cover; the edit page's Done sits in the page, as on desktop.
- From 768 px: the tab bar is 440 px and the docks 560 px, centred. Explore and Saved rows sit in two columns, three from 1200 px. Trips cards sit in two columns.
- Sort moves to the start of the chip row, and the row scrolls with a fade at its end.
- The Map button sits at the row's start, over the photos. From 768 px it sits beside the tray instead of above it.
- `PARKS_PAGE_SIZE` becomes 12: it fills two and three columns evenly and keeps the pager off the first phone screen.
- The edit page hides park photos under 400 px. Saved wraps names to two lines.
- While a text field has focus on a touch screen, the tab bar and docks hide.

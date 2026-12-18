# Explore postcards (#436)

The owner picked direction B from the Explore rows preview.

## Change

- `client/src/components/ParksList.tsx` renders each park as a postcard.
  - A 3:2 photo has the glass `HeartButton overlay` at the top right.
  - A glass "Add to trip" pill sits at the bottom right. A picked park reads "In trip".
  - Name, state and distance sit under the photo.
  - The photo and text stay one open button with today's label.
- `AddButton` gains a labelled glass pill form for the row.
- The pill's "In trip" state replaces `PickedTag`, which only the row used, so `PickedTag` goes.
- Row photos use `TRIP_CARD_IMAGE_WIDTH(S)`, as Saved does, and drop `ROW_IMAGE_WIDTH(S)`.
- The grid is one column, two from 768 px and three from 1024 px.

## Tests

- `__tests__/parkPhotos.test.tsx` expects the 480w and 720w srcset and the new `sizes`.
- A ParksList test checks the pill text for picked and unpicked parks.

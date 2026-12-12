# Visit date input (#13)

## Change

- `ActionControls` keeps the typed date in local state, so React never writes an empty value over a partial date.
- An in-range date sets the trip draft's visit date at once.
- On blur, a complete date outside today to today + 7 clears the trip draft's visit date and shows an inline message.
- The message is linked with `aria-describedby` and marks the input `aria-invalid`.
- A change to the trip draft's visit date from elsewhere, such as `resetDraft`, replaces the local value and clears the message.

## Tests

`client/__tests__/ActionControls.test.tsx` renders `ActionControls` inside `TripDraftProvider` and a `MemoryRouter`:

- typing partial years keeps the field's value, and the final in-range date sets the draft;
- an out-of-range date stays in the field and shows the linked message on blur;
- resetting the draft clears the field and the message.

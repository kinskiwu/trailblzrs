# Plan inputs in the trip draft (#27)

## Change

- `TripDraftContext.tsx` holds `planForm`, the Plan page's inputs: start, end, trip type, Leave on, max driving and the edited car. An unset field falls back to the saved route or the default.
- `updatePlanForm(changes)` merges changes. `startEditing`, `stopEditing` and `resetDraft` clear the form, so an edited trip pre-fills and a new trip starts clean.
- `resetDraft` bumps `resetCount`. `ActionControls.tsx` keys the visit date field on it, so a reset clears typed text and its error.
- `Plan.tsx` reads and writes `planForm` instead of local state. The gas price focus flag stays local.

## Tests

- `Plan.integration.tsx`: set the inputs, leave `/plan`, come back, and see them kept. Editing a second trip shows that trip's settings.
- `TripDraft.test.tsx`: `stopEditing`, `startEditing` and `resetDraft` clear the form.
- `ActionControls.test.tsx`: a reset clears a rejected date and its error.

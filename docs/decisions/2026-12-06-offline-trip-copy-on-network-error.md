# Decision: a trip that fails with a network error counts as offline

Date: 2026-12-06. Decided by: repo owner.

Plan Task 18 Step 5 showed "This trip hasn't been opened on this device yet. Connect to load it." only when `onlineManager.isOnline()` was false. On Wi-Fi with no internet the browser still reports online, so an unopened trip showed `Failed to load trip: Network Error` instead.

The trip page now shows that copy when the trip query has no data and either `onlineManager.isOnline()` is false or the request failed with a network error (an axios error with no response). A request the server answered with an error status still shows the load error. Step 5 and Review Focus 4 in the plan say so.

The owner's words, when the reviewers' needs-owner finding on the `onlineManager.isOnline()`-only rule was put to them: "Change Step 5".

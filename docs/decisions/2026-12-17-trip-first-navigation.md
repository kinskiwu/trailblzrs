# Decision: trip-first navigation

Date: 2026-12-17. Decided by: repo owner.

This replaces the tab set in `docs/decisions/2026-12-06-sketch-gaps.md` and the three-tab layout of the 2026-12-13 next-features design. `docs/plans/357-trip-first-navigation.md` plans the work.

## Why

Two phone reviews at 390 px found the trip flow hard to follow. A first trip needs about five taps before the date is set. Saving a trip takes four buttons over three screens: "Plan trip", "Plan my route", "Use this plan" and "Create trip". The tab bar hides on Plan, on a trip and while parks are picked. The owner found "create plan" and "plan your trip" confusing and asked for one action.

## What changes

- **Tabs.** The tabs become Explore, Saved and Trips, and the bar stays visible on every signed-in page. Saved replaces Plan and lists the parks marked with the heart.
- **One action.** "Create trip" is the only way to start a trip. It appears in the bottom bar once a park is picked, and as "New trip" on Trips.
- **No date to add a park.** The plus button adds a park at once. The trip's dates come from its "Leave on" date.
- **One trip page.** "Create trip" saves the trip and opens one page. That page holds the parks in order, "Leave on", the start point, and the car and gas line. "Edit" on a trip opens the same page.
- **Saved from the first tap.** The server saves a trip before it has a route or dates, and the page saves each change. A reload loses nothing.
- **Route builds itself.** The route reloads when the parks, their order, the start point or the date change. The page waits for changes to stop before it asks. Changing the car or the gas price reuses the last route.
- **Words.** Buttons use "trip" and never "plan".

## What stays

- Three tabs, palette C and the cat-van icon.
- The 7-day "Leave on" window.
- No browser storage. Trips, drafts and the theme choice live in MongoDB Atlas.
- Trips store Google place IDs and no other Google content.
- The account menu sits in the page header, apart from the tab bar.

## Cost

The route reloads only on changes that move the route, so Routes calls stay close to today's count. Each "Plan my route" press makes one call today. Rapid reordering would add calls, which the wait before asking limits.

## Sources

- The 2026-12-17 UI and UX phone reviews measured a 3,950 px park sheet and a 5,908 px five-park trip.
- Wanderlog creates a trip first and adds places inside it ([iMore walkthrough](https://www.imore.com/apps/travel-apps/wanderlog-iphone-travel-app-trip-planning), [Wanderlog FAQ](https://wanderlog.com/blog/faq)).
- Roadtrippers starts a trip from Quick Start and adds dates later ([Roadtrippers get started](https://roadtrippers.com/get-started/)).
- Apple asks apps to keep the tab bar visible ([HIG tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)).

# Decision: only significant releases get a version

Date: 2026-12-16, rewritten 2026-12-18. Decided by: repo owner.

- **Versions:** a significant release gets a new version, a `CHANGELOG.md` entry and a GitHub Release. The owner decides which releases are significant.
- **Small fixes:** layout fixes, polish and other small changes ship to `main` with no version bump. The next significant release's notes list them where users would notice.
- **v1.0.0:** its notes cover the app as deployed on 2026-12-16. Later small fixes, such as the Plan screen layout fix, go into the next version's notes.
- **Tags and releases:** after the release PR merges, an agent may create the `vX.Y.Z` tag on its merge commit and publish the GitHub Release. The release notes are that version's `CHANGELOG.md` entry.

The owner's words: "I only want to bump like significant versions so we're not overwhelming my repo." Asked what v1.0.0 should cover, the owner chose "Cut v1 now". On 2026-12-18 the owner said agents can create the tag and the release.

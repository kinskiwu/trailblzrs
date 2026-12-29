# Security

**Report vulnerabilities privately with [GitHub's report form](https://github.com/kinskiwu/trailblzrs/security/advisories/new).**

Do not open a public issue or pull request. Include:

- the page, request or file that triggers it
- the steps to repeat it
- what an attacker gains

Test on a [local copy](README.md#run-locally), not the live app. Leave real passwords, keys and other people's data out of the report.

## What counts

Report anything that gets past a control the app relies on, such as:

- using the app without an account
- changing another person's trip, or reading one without an account
- a server key or password in a response, a log or the client bundle

The Google Maps browser key is public by design. Report it only if it works outside its limits.

## Fixes

Fixes land on `main`, and the live app runs from there.

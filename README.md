# Noon Onsite Tracker

Internal Next.js tracker for manager, onsite, and design workflows, built to run with Google Sheets as the data store and Google Apps Script as the bridge layer.

## Current architecture
- App framework: Next.js App Router in `src/app`
- Shared business/data layer: `src/lib/store.ts`
- Sheets bridge adapter: `src/lib/google-sheets.ts`
- Sheet schema source of truth: `src/lib/sheet-schema.ts`
- Apps Script project files: `apps-script/`
- Business-date rules: Dubai date/time is the operational source of truth
- Access control: role-based sign-in backed by env passwords and a signed session cookie

## Required app env vars
Copy `.env.example` and fill in:

- `APPS_SCRIPT_WEB_APP_URL`
- `APPS_SCRIPT_SHARED_SECRET`
- `APPS_SCRIPT_TIMEOUT_MS`
- `AUTH_SESSION_SECRET`
- `AUTH_MANAGER_PASSWORD`
- `AUTH_ONSITE_PASSWORD`
- `AUTH_DESIGN_PASSWORD`
- `ACTIVITY_LOG_RETENTION_DAYS`
- `ACTIVITY_LOG_READ_LIMIT`

## Apps Script setup
See:

- `apps-script/README.md`
- `docs/google-sheets-schema.md`
- `docs/google-sheets-operations.md`

## Spreadsheet shape
The live spreadsheet uses:

- `Tasks`
- `Users`
- `Activity`

Header order should match `src/lib/sheet-schema.ts`.

## Local app scripts
- `npm run seed:apps-script`
- `npm run verify:apps-script`

These are optional helpers for first-time live setup after the Apps Script web app is deployed.

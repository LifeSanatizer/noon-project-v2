# Google Sheets + Apps Script Operations

## Production shape
- Google Sheets is the database.
- Google Apps Script is the backend bridge and automation layer.
- The Next.js app calls Apps Script, not Google Cloud APIs.

## One-time setup
1. Create a spreadsheet for the app.
2. Create or bind an Apps Script project to that spreadsheet.
3. Copy the files from `apps-script/` into the Apps Script project.
4. Set Apps Script script properties:
   - `APP_SHARED_SECRET`
   - `TASKS_SHEET_NAME`
   - `USERS_SHEET_NAME`
   - `ACTIVITY_SHEET_NAME`
   - `ACTIVITY_RETENTION_DAYS`
   - `SPREADSHEET_ID` only if the script is standalone
5. Deploy the Apps Script project as a web app.
6. Put the web app URL and shared secret into the app env vars:
   - `APPS_SCRIPT_WEB_APP_URL`
   - `APPS_SCRIPT_SHARED_SECRET`
7. Start the app and check `/api/health`.

## App env vars
- `APPS_SCRIPT_WEB_APP_URL`
- `APPS_SCRIPT_SHARED_SECRET`
- `APPS_SCRIPT_TIMEOUT_MS`
- `AUTH_SESSION_SECRET`
- `AUTH_MANAGER_PASSWORD`
- `AUTH_ONSITE_PASSWORD`
- `AUTH_DESIGN_PASSWORD`
- `ACTIVITY_LOG_RETENTION_DAYS`
- `ACTIVITY_LOG_READ_LIMIT`

## Required spreadsheet tabs
- `Tasks`
- `Users`
- `Activity`

The app and Apps Script can create missing tabs and headers during schema setup, but the names should stay stable after go-live.

## Schema setup
Header order should match:

- `src/lib/sheet-schema.ts`
- `docs/google-sheets-schema.md`

## Seeding
Recommended order:
1. Ensure schema exists.
2. Seed users first.
3. Seed tasks second.
4. Start with activity empty.

Helpers:
- `npm run seed:apps-script`
- `npm run verify:apps-script`

## Verification checklist
- `/api/health` reports `mode: "apps-script"` and `ok: true`
- manager login works
- manager dashboard loads
- create task works
- edit task works
- onsite availability update works
- planner drag update works
- manager activity log receives new rows

## Archive policy
The activity log should stay append-only in the main `Activity` tab, but Apps Script should archive older rows periodically into quarter-based archive tabs such as:

- `Activity_Archive_2026_Q2`

The bridge includes:
- `installActivityArchiveTrigger()`
- `runScheduledActivityArchive()`

## Safe operating rules
- Do not manually rename required headers.
- Do not duplicate `taskId` or `userId`.
- Do not manually edit `updatedAtIso`.
- Prefer using the app for writes once live.

# Apps Script Setup

Use this file as the full setup checklist for connecting the app to Google Sheets through Google Apps Script.

## 1. Create the spreadsheet
1. Open Google Sheets.
2. Create one spreadsheet for this app.
3. Create these tabs exactly:
   - `Tasks`
   - `Users`
   - `Activity`

## 2. Create the Apps Script project
1. Open Google Apps Script.
2. Create a new project.
3. Either:
   - bind it to the spreadsheet, or
   - keep it standalone and store the spreadsheet id in script properties later.

## 3. Add the Apps Script files
1. In Apps Script, create:
   - `Code.gs`
   - `appsscript.json`
2. Copy the contents from:
   - `apps-script/Code.gs`
   - `apps-script/appsscript.json`

## 4. Configure Apps Script properties
Open `Project Settings` -> `Script properties` and add:

```text
APP_SHARED_SECRET=<long random secret>
TASKS_SHEET_NAME=Tasks
USERS_SHEET_NAME=Users
ACTIVITY_SHEET_NAME=Activity
ACTIVITY_RETENTION_DAYS=120
```

Add this too only if the script is standalone:

```text
SPREADSHEET_ID=<your spreadsheet id>
```

## 5. Deploy the Apps Script web app
1. Click `Deploy`.
2. Click `New deployment`.
3. Choose `Web app`.
4. Set:
   - Execute as: `Me`
   - Access: whichever option works for your Google account/org and still allows your app to call the script
5. Deploy it.
6. Copy the web app URL.

## 6. Configure app env vars
Open `e:\Noon Project V2\.env.local` and add:

```env
APPS_SCRIPT_WEB_APP_URL=your_web_app_url_here
APPS_SCRIPT_SHARED_SECRET=the_same_secret_you_used_in_apps_script
APPS_SCRIPT_TIMEOUT_MS=15000

AUTH_SESSION_SECRET=replace-this-with-a-long-random-string
AUTH_MANAGER_PASSWORD=manager123
AUTH_ONSITE_PASSWORD=onsite123
AUTH_DESIGN_PASSWORD=design123

ACTIVITY_LOG_RETENTION_DAYS=120
ACTIVITY_LOG_READ_LIMIT=500
```

## 7. Restart the app
1. Stop the dev server.
2. Start it again:

```powershell
npm run dev
```

## 8. Check health
Open:

```text
http://localhost:3000/api/health
```

You want to see:
- `mode: "apps-script"`
- `ok: true`

## 9. Seed the sheet
Run:

```powershell
npm run seed:apps-script
```

This uses:
- `seed-data/users.json`
- `seed-data/tasks.json`

## 10. Verify the bridge
Run:

```powershell
npm run verify:apps-script
```

You should see successful health output plus row counts for:
- users
- tasks
- activity

## 11. Sign in
Use one of these:
- `manager` with `manager123`
- `onsite` with `onsite123`
- `design` with `design123`

## 12. Test the app
Verify:
1. manager dashboard loads
2. create task works
3. edit task works
4. onsite availability update works
5. planner drag update works
6. manager activity log receives rows

## 13. Install the archive trigger
In Apps Script, run this function once manually:

```javascript
installActivityArchiveTrigger()
```

That installs the scheduled archive job for old activity rows.

## 14. Reference files
- `apps-script/README.md`
- `docs/google-sheets-operations.md`
- `docs/google-sheets-schema.md`
- `src/lib/sheet-schema.ts`

## Notes
- Do not rename required headers after go-live.
- Do not manually duplicate `taskId` or `userId`.
- Do not manually edit `updatedAtIso`.
- Prefer using the app as the write surface once live.

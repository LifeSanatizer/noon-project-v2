# Apps Script Bridge

This Apps Script project is the live bridge between the Next.js app and Google Sheets.

## Script properties to set
- `APP_SHARED_SECRET`
- `TASKS_SHEET_NAME` default `Tasks`
- `USERS_SHEET_NAME` default `Users`
- `ACTIVITY_SHEET_NAME` default `Activity`
- `ACTIVITY_RETENTION_DAYS` default `120`
- `SPREADSHEET_ID` optional if the script is standalone instead of bound

## Deploy
1. Open Google Apps Script.
2. Create a project and paste in `Code.gs`.
3. Add `appsscript.json` settings if needed.
4. Set the script properties listed above.
5. Deploy as a web app:
   - Execute as: `Me`
   - Access: only your chosen deployment audience that the app can reach
6. Copy the web app URL into `APPS_SCRIPT_WEB_APP_URL` in the app.

## Useful functions
- `doPost` handles all app requests.
- `installActivityArchiveTrigger()` installs a daily archive trigger.
- `runScheduledActivityArchive()` is the trigger target.

## Supported actions
- `health`
- `ensureSchema`
- `readTasks`
- `readUsers`
- `readActivity`
- `appendTask`
- `updateTask`
- `appendUser`
- `updateUser`
- `appendActivity`
- `archiveActivity`

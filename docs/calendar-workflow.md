# Calendar Workflow

## Edit Rights
- `Manager` users can create, edit, drag, resize, and delete calendar events in the app.
- `Onsite` users can open the Calendar workspace but are view-only there.
- Google Sheets generated view tabs are intended for reading, not direct manual editing.

## Standard Formats
- Dates: `YYYY-MM-DD`
- Times: `HH:mm`
- Time zone: `Asia/Dubai` by default unless a row explicitly stores another zone
- Planner types: `Q2_HW`, `P1`, `TOPICAL`

## Raw Tabs
- `PlannerEventsRaw`
- `AvailabilityRaw`

Managers should edit structured rows in those raw tabs if they need to work from Sheets directly.

## Generated Tabs
- `Planner_Home`
- `Planner_Q2_HW`
- `Planner_P1`
- `Planner_Topical`
- `Availability_Month`
- `Availability_Holidays`
- `Coverage_Impact`

These tabs are rebuilt from the raw tabs and should be treated as generated views.

## Rebuild Behavior
- App-side calendar event writes call the Apps Script rebuild step automatically when Sheets mode is enabled.
- Apps Script can also rebuild the generated tabs manually through the `rebuildCalendarViews` action.
- If the generated tabs ever look stale, redeploy the Apps Script web app and trigger a rebuild.

## Long Campaigns
- Long campaigns stay as one parent event row with `startDate` and `endDate`.
- Optional sub-phases are linked by `parentEventId` and can have their own spans.
- Generated month views render the same underlying event across every month it overlaps.

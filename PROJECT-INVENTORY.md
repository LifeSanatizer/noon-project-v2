# Noon Onsite Master Tracker – Project Inventory

**Last updated:** March 2025  
**Purpose:** Single source of truth for what’s done vs what’s left. See also **`CHECKLIST.md`** for a concise checklist.

---

## 1. What This App Is

Web app for noon.com’s onsite team to:

- Replace messy Google Sheets with one place for **campaigns, deadlines, and deployments**.
- Give **managers** a master view (go live today/tomorrow/this week, briefs, design checks, delayed).
- Give **onsite** users a daily view: “go live today” and “brief design today,” with task allocation and visibility for the whole team.

Backend: **Node.js + Express**; data in **Google Sheets** (or **demo in-memory store** via `DEMO_MODE`).  
Frontend: **vanilla JS**, **Iconify** icons, **JetBrains Mono**, light/dark theme (cafe brown / Tokyo night).

---

## 2. Done ✅

### Backend

- **Data:** Google Sheets API adapter (`backend/src/sheets.js`) or demo store (`store.demo.js`); server falls back to demo if Sheets not configured.
- **APIs:** `GET/POST/PATCH /api/tasks`, `GET /api/tasks/:id`, `GET/POST/PATCH/DELETE /api/users`, `GET /api/health`.
- **Task filtering:** `?owner=`, `?excludeSnoozed=true`, `?status=`, `?priority=` applied server-side.
- **Static:** Serves `frontend/` at `/`.

### Frontend – Shell & UX

- **Role selection** → **User selection** (onsite vs manager; list of users from API).
- **Header:** Logo + two clocks (Local, Dubai) **left-aligned**; seconds in both; symmetric clock cards (120px); Iconify icons (home-city for Local, map-marker for Dubai); theme toggle and “Switch user” on the right.
- **Theming:** Light (cafe/paper) and dark (Tokyo night), persisted in `localStorage`.
- **Confetti** on “Mark live,” “Mark briefed,” and “Create task”; cleanup so it doesn’t bug out on repeated triggers.

### Frontend – Onsite View

- Greeting + two columns: **“Go live today”** and **“Brief design today”** (filtered by current user and today’s date).
- Task cards (campaign name, priority, type, brand, market, dates); click → **task detail drawer**.
- In drawer: **Mark live** (sets deploymentStatus = Live, actualGoLiveDate) and **Mark briefed** (sets briefStatus, briefSentDate); actions only enabled in the right context.

### Frontend – Manager View

- Greeting + **New task** and **Manage users**.
- **KPI tiles:** Go live today, Go live tomorrow, Briefs due today, Design checks today, Delayed / on hold.
- **Two columns:** “Today – Go live” and “Today – Briefs due” (all tasks, not per-owner).
- **New task modal:** Campaign name, brand, market, priority, request type, assigned owner (datalist from onsite users), requested start date, brief due date; quick date buttons (Today, +1, +7, etc.).
- **Manage users modal:** List of users (with edit/delete); form to add user (name, email, phone, role, avatar URL).

### Task model & drawer

- Full edit in drawer: campaign, brand, market, priority, request type, owners, dates, deployment status, snooze, Brand assets link, Final assets link, Additional Drive link, Comments/notes.

### Docs (for reference)

- `master-tracker-columns.md` – Full column/spec from the original Sheets plan (design SLA formulas, validation lists, etc.).
- `views-and-dashboards.md` – Manager / Onsite / Design views and formulas (Sheets-oriented but useful for logic).
- `automation-spec.md` – Daily reminders, design SLA reminders, snooze (originally for Apps Script; not implemented in app yet).

---

## 3. Not Done / Left to Do

### High value (core workflow)

1. **Backend task filtering**  
   `GET /api/tasks?owner=...&excludeSnoozed=true` – Server has `buildTaskFilter()` but the filter loop expects `cond.type` while `clauses` are strings, so **query params are not applied**; frontend does all filtering client-side. Fix: make backend apply owner + excludeSnoozed (and optionally status/priority) so responses are correct and future server-side views are possible.

2. **Manager: “Go live tomorrow” and “Next 7 days” lists**  
   Plan and `views-and-dashboards.md` describe manager seeing tomorrow + next 7 days. Currently only “Go live today” and “Briefs due today” are shown. Add two more columns/sections and wire to existing `loadManagerOverview()` (which already computes `goLiveTomorrow`; next-7-days can be added there).

3. **Task drawer: edit task + add Final Assets / Drive link**  
   Drawer is read-only except for “Mark live” / “Mark briefed.” Need: edit basics (e.g. dates, owner) and **editable Final assets link** (and optionally Brand assets link) so anyone can paste the Drive link when design is ready.

4. **Snooze / push back (delayed campaigns)**  
   Data model has `snoozeUntil` and `DeploymentStatus` (e.g. Delayed – stock/brand). No UI yet to: set status to “Delayed – …” or set “Snooze until [date]” from the task drawer. Add controls in drawer (and optionally in manager “Delayed” list).

5. **Design SLA and “Design checks today”**  
   Spec: BriefDueDate = start − design SLA; DesignExpectedDate = BriefSentDate + design SLA. Backend stores `designSlaDays`, `designExpectedDate` but doesn’t auto-compute them. Options: (a) compute on create/patch when requestType/assetPackage/briefSentDate change, or (b) let manager set them manually. Also: manager view already has “Design checks today” count; consider a **Design view** tab or section listing tasks where design expected date is today and final assets link is missing (and allow adding the link there).

### Medium value (nice to have)

6. **New task form: Asset package + design SLA**  
   Add Asset package dropdown (brand ready / need polish / full design / text only) and optional Design SLA days (or auto-fill from request type + asset package per `master-tracker-columns.md`). Would improve briefing and design-check workflows.

- ~~**Manager: view by owner / unassigned**~~ **DONE** – "Unassigned – assign owner" section shows tasks with no assigned owner; click to open drawer and assign.
- ~~**New task: backup owner**~~ **DONE** – Create task form has Backup owner field (datalist); payload includes `backupOwner`.

7. **Daily reminders (email/in-app)**  
   `automation-spec.md` describes daily “go live today” and “brief today” reminders per onsite user + manager summary. Not implemented. Would require a cron/scheduled job and email (or in-app notifications).

8. **Design SLA reminder**  
   After design turnaround: “Check if design is ready and add asset link.” Could be a scheduled job or a prominent “Design checks today” section with link to add Final assets.

### Lower priority / future

9. **Reporting / KPIs**  
   On-time launches, average delay, etc. (mentioned in plan). Not started.

10. **Desert day/night backgrounds + theme toggle animation**  
    Earlier idea: full-page desert images for light/dark and small animation (stars/sand) on theme toggle. Not implemented; UI currently uses flat theme colors.

11. **Optional: Embed Iconify or self-host icons**  
    Icons loaded from CDN; could be bundled for offline or faster load.

---

## 4. Tech Stack Summary

| Layer    | Tech |
|----------|------|
| Backend  | Next.js App Router, server actions, Apps Script bridge, in-memory demo fallback |
| Data     | Google Sheets (Tasks + Users + Activity) via Apps Script, or in-memory demo |
| Frontend | Vanilla JS, one HTML, one CSS, Iconify CDN |
| Font     | JetBrains Mono (Google Fonts) |
| Run      | `npm run dev` in backend, then `http://localhost:4000` (or `DEMO=1` for demo mode) |

---

## 5. Suggested Next Steps (recent: allocation + drawer edit done)

- **Quick win:** Fix backend task filtering so `?owner=` and `?excludeSnoozed=true` work.
- **High impact:** Add “Go live tomorrow” and “Next 7 days” to manager view; add editable Final (and Brand) assets link + basic task edit in the task drawer; add Snooze / Delayed status in the drawer.
- **Then:** Design checks section + optional design SLA auto-fill and reminder flow; after that, daily reminders and reporting if you want them.

If you tell me your priority (e.g. “drawer edit + links first” or “manager tomorrow/7 days”), we can break it into concrete steps and implement.

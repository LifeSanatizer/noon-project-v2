---
name: noon-onsite-master-tracker
overview: Design a structured task and campaign tracking system for the noon onsite team using a master view, clear ownership, SLAs for design work, and automated reminders so deadlines and deployments stop getting missed.
todos:
  - id: define-columns
    content: Finalize and document the exact column list and data validation rules for the Master Tracker sheet.
    status: completed
  - id: design-views
    content: Design the Manager Dashboard, per-person daily views, and Design View based on filters/query formulas.
    status: completed
  - id: spec-automation
    content: Specify the exact logic and triggers for daily reminders, SLA checks, and snooze handling for delayed tasks.
    status: completed
isProject: false
---

## Noon Onsite Master Tracking System – Detailed Plan

### 1. Objectives (What we are trying to fix)

- **Single source of truth**: Replace the current 3 messy/fragmented sheets with one structured system where every campaign/task lives once and is referenced everywhere else.
- **On-time launches**: Make it hard to miss start/end dates by surfacing "go live today", "go live tomorrow" and "go live in 7 days" clearly for the manager and the onsite team.
- **Right-time briefing to design**: Automatically tell onsite when a task must be briefed so design has exactly the right SLA window (3/4/5 days) without overloading them too early.
- **Team-wide visibility**: Anyone can see anyone else’s tasks and pick up work if a teammate is off.
- **Robust to change**: Handle ad‑hoc urgent requests and last‑minute campaign delays (stock/brand issues) without losing track of anything.
- **Smooth handoff to deployment**: As soon as assets are ready, make it trivial to add the Drive link, so whoever is online can deploy.

---

### 2. Target Setup (High level design)

- **Core tools (Phase 1)**: Google Sheets + Google Drive + optional Gmail/Chat reminders (via Apps Script or simple filters).
- **Core artefacts**:
  - `**Master Tracker` sheet**: One main table containing every campaign/task, its dates, owners, status, design needs, links, and SLAs.
  - `**Commercial Intake` view**: Structured way to ingest tasks from commercial (can be a tab that mirrors or imports from the existing commercial sheet).
  - `**Design Request` view**: Filtered view that the design team (or POC) can use to see confirmed briefs and their SLAs.
  - `**Manager Dashboard` view**: A clean, simple summary page for today/tomorrow/this week and per-person allocations.
  - `**Onsite Daily View`**: Per-person filtered or automated daily email/section: "Go live today" and "Brief today".

---

### 3. Data Model – Columns in `Master Tracker`

Each row represents one campaign or onsite task (e.g., single widget update, banner set, homepage refresh).

- **Identification & ownership**
  - `**Task ID`**: Auto-generated unique ID (e.g., `YYYYMMDD-###`) for reference in email/Slack.
  - `**Campaign / Activity Name`**: Clear, human-readable name (e.g., "Ramadan Frozen Food Launch").
  - `**Brand`**: Brand name (e.g., "Almarai").
  - `**Category`**: High-level category (e.g., Grocery, Beauty, Electronics).
  - `**Market`**: e.g., `UAE`, `KSA`, etc.
  - `**Assigned Onsite Owner`**: One of the 5 team members.
  - `**Backup/Secondary Owner`** (optional): For coverage when primary is off.
- **Dates & lifecycle**
  - `**Date Added / Request Date`**: When the request entered onsite’s tracker.
  - `**Requested Start Date (Go Live)`**: When the campaign should be visible onsite.
  - `**Requested End Date`**: When the campaign should be taken down.
  - `**Design Type`**: Dropdown – `Banners`, `P1 widgets`, `HW`, `Full page + HW + banners`, `No design required`.
  - `**Design SLA (days)`**: Auto-calculated from `Design Type` (3/4/5 or 0).
  - `**Brief Due Date`**: `Requested Start Date - Design SLA`.
  - `**Design Expected Delivery Date`**: `Brief Sent Date + Design SLA` (once brief is actually sent).
  - `**Actual Go Live Date`**: When it actually went live.
  - `**Actual End Date`**: When it actually came down.
- **Design workflow fields**
  - `**Brief Status`**: Dropdown – `Not needed`, `Not briefed`, `Brief due today`, `Briefed`, `Design in progress`, `Design delayed`, `Design done`.
  - `**Brief Sent Date`**: When onsite sent the brief to design.
  - `**Design Team Owner`**: Name/alias of designer or design POC (optional but helpful).
  - `**Design Check Reminder Status`**: e.g., `Not due`, `Check today`, `Checked – waiting`, `Assets received`.
  - `**Assets Drive Link`**: URL field for Google Drive link.
  - `**Assets Ready?`**: Checkbox/dropdown (`Yes/No`).
- **Deployment & status fields**
  - `**Deployment Status`**: Dropdown – `Not started`, `Ready to deploy`, `Go live today`, `Live`, `Paused`, `Completed`, `Cancelled`, `Delayed – stock`, `Delayed – brand`, `Delayed – other`.
  - `**Deployment Platform(s)`**: e.g., `App only`, `Web + App`, `Desktop HW`, etc.
  - `**Notes / Risks`**: Free text (e.g., "Stock confirmation pending from brand").
  - `**Last Updated By`** & `**Last Updated On`**: For accountability.
- **Commercial mapping fields**
  - `**Commercial Requester`**: Person in commercial who raised it.
  - `**Commercial Reference / Row ID`**: To trace back to their original sheet.
  - `**Priority`**: `P0 (Ad-hoc/Urgent)`, `P1`, `P2` etc.

This structure makes it possible to slice the data into the multiple views you need without duplicating.

---

### 4. Key Views & Dashboards

#### 4.1 Manager Master View

- **Purpose**: At a glance, answer: what must go live now, what is being briefed, who is overloaded, and what’s at risk.
- **Implementation**:
  - Use a `Manager Dashboard` tab with filtered tables or QUERY formulas pulling from `Master Tracker`.
  - Sections:
    - `**Go Live Today`**: All rows where `Requested Start Date = TODAY()` and `Deployment Status` in (`Not started`, `Ready to deploy`).
    - `**Go Live Tomorrow`**: `Requested Start Date = TODAY()+1`.
    - `**Go Live Next 7 Days`**: `Requested Start Date` between `TODAY()+2` and `TODAY()+7`.
    - `**Briefs Due Today`**: `Brief Due Date = TODAY()` and `Brief Status = Not briefed`.
    - `**Overdue Briefs`**: `Brief Due Date < TODAY()` and `Brief Status` still `Not briefed`.
    - `**Design Check Today`**: `Design Expected Delivery Date = TODAY()` and `Design Check Reminder Status = Not due`.
    - `**Delayed / At Risk`**: Any row where `Deployment Status` includes `Delayed` or `Design delayed`.
  - Show **owner** and **priority** prominently so manager can quickly reallocate workload.

#### 4.2 Per-Person Daily View (for onsite team)

- **Purpose**: When each team member logs in, they immediately know:
  - Which tasks **must be taken live today**.
  - Which tasks **must be briefed today** to meet SLAs.
- **Implementation options**:
  - Option A: Use a filtered view per person in the same sheet (filter by `Assigned Onsite Owner` and date conditions).
  - Option B: Use Apps Script to send each person a daily email or Chat message with a mini-table of their `Go Live Today` and `Brief Today` items.
- **Logic**:
  - `**My Go Live Today`**: `Assigned Onsite Owner = me` and `Requested Start Date = TODAY()` and `Deployment Status` not `Completed/Cancelled`.
  - `**My Brief Today`**: `Assigned Onsite Owner = me` and `Brief Due Date = TODAY()` and `Brief Status = Not briefed`.

#### 4.3 Design View

- **Purpose**: Give design a single list of what is coming to them and when, without sending random emails.
- **Implementation**:
  - `Design View` tab filtered on rows where `Brief Status` in (`Briefed`, `Design in progress`, `Design delayed`) and `Assets Drive Link` is empty.
  - Sorted by `Design Expected Delivery Date` so they can see upcoming deadlines.

#### 4.4 Reporting View (optional initially)

- **KPIs**:
  - % of campaigns launched on time vs requested date.
  - Average delay (in days) by root cause (stock, brand, design, onsite delay).
  - Design SLA adherence: % delivered within 3/4/5 days.
  - Workload per onsite team member (active tasks per week).

---

### 5. Core Workflows – End-to-End

#### 5.1 From Commercial Request to Onsite Task

1. **Commercial fills their existing sheet** with basic info (campaign name, brand, category, dates, markets, design needs, priority).
2. **Manager/onsite POC reviews new commercial entries** at a fixed cadence (e.g., daily or twice a week).
3. For each accepted request, manager **creates or imports a row in `Master Tracker`**:
  - Map all commercial fields.
  - Assign `**Assigned Onsite Owner**` (and optional **backup**).
  - Confirm `**Design Type`** and thus `**Design SLA`**.
  - The sheet formula automatically calculates `**Brief Due Date`**.
4. The task now appears in:
  - The **manager’s Master View**.
  - The **assigned onsite owner’s upcoming list**.

#### 5.2 Briefing Design at the Right Time

1. Until `TODAY()` reaches `**Brief Due Date`**, task will sit in **"Upcoming"** for the onsite owner but **not** clutter the day’s action list.
2. When `TODAY() = Brief Due Date`:
  - Task appears in `**Briefs Due Today`** section for both manager and owner.
  - Optional: Apps Script sends an email or Chat reminder to the **assigned owner** with the task details, asking them to brief design.
3. The onsite owner sends the brief to design (following your existing brief format) and then updates:
  - `Brief Status` → `Briefed`.
  - `Brief Sent Date` → `TODAY()`.
  - `Design Expected Delivery Date` → `Brief Sent Date + Design SLA` (formula can help).
4. The task appears in `**Design View`** and is now visible for the design team.

#### 5.3 Checking with Design After SLA Window

1. On the day `TODAY() = Design Expected Delivery Date` and `Assets Drive Link` is still empty:
  - `Design Check Reminder Status` automatically flags as `**Check today`**.
  - This row appears in `**Design Check Today`** section on the manager dashboard.
  - Optional: Apps Script sends a reminder email/Chat to the onsite owner to follow up with design.
2. The onsite owner checks with design:
  - If **assets are ready**, they:
    - Paste `**Assets Drive Link`**.
    - Set `**Assets Ready?`** → `Yes`.
    - Set `**Design Check Reminder Status`** → `Assets received`.
  - If **assets are delayed**, they:
    - Update `Brief Status` or `Deployment Status` with reason (e.g., `Design delayed`).
    - Add note in `Notes / Risks`.

#### 5.4 Deploying When Assets Are Ready

1. As soon as `Assets Ready? = Yes` and `Requested Start Date` is within a defined range (e.g., today or in the past):
  - The task will appear under `Ready to deploy` / `Go live today` in the **onsite owner’s daily view**.
2. Any team member can click the `**Assets Drive Link`**, download/use assets, and deploy, even if the primary POC is off.
3. After deployment, onsite updates:
  - `Deployment Status` → `Live`.
  - `Actual Go Live Date` → `TODAY()`.
4. When end date is reached or campaign is manually ended, onsite updates:
  - `Deployment Status` → `Completed`.
  - `Actual End Date`.

#### 5.5 Handling Ad-hoc/Urgent Tasks (P0)

1. Manager or onsite POC creates a new row with `Priority = P0 (Ad-hoc/Urgent)`.
2. Design SLA may be **overridden** (e.g., 0–1 day) and `Brief Due Date` can be set to `TODAY()`.
3. Manager manually coordinates with design to confirm feasibility and assign designer.
4. The row is flagged visually (e.g., red) in **Manager Dashboard** and **Design View** to show exceptional treatment.
5. These tasks remain visible for reporting so management can see how many exceptions are happening.

#### 5.6 Handling Delays (Stock / Brand / Other)

1. If a campaign cannot go live as planned due to stock or brand issues, onsite updates:
  - `Deployment Status` → `Delayed – stock`, `Delayed – brand`, or `Delayed – other`.
  - `Requested Start Date` and/or `Requested End Date` → new dates once confirmed.
2. Add a `**Snooze Until`** date:
  - New column: `Snooze Until` – the next date we want to be reminded about this task.
3. Logic:
  - While `TODAY() < Snooze Until`, the task is hidden from **day-to-day action views** but remains visible in a **"Snoozed"/"On hold"** section for manager.
  - When `TODAY() = Snooze Until`, it **re-enters** normal filters (e.g., upcoming briefs or go live reminders) and triggers follow-ups again.

---

### 6. Permissions & Visibility

- **Sheet sharing**:
  - `Master Tracker` is shared **view-only** to broader stakeholders (e.g., commercial) and **edit** to the onsite team + manager.
  - Design team gets **view** or **comment** access to the `Design View` tab, or a separate filtered sheet linked from the master.
- **Per-person views**:
  - Use **Filter views** in Google Sheets so each onsite team member can quickly switch to "My Tasks" without changing the underlying data.
  - Alternatively, build per-person tabs that use QUERY filters by `Assigned Onsite Owner`.
- **Audit and control**:
  - Protect key formula columns (`Brief Due Date`, `Design SLA`, `Design Expected Delivery Date`) so only admin/manager can edit.

---

### 7. Automation & Reminders (Phase 1 with Google Apps Script)

If allowed, lightweight automation can handle daily reminders and reduce manual checking.

- **Daily reminder script** (runs every morning):
  - For each onsite team member:
    - Query `Master Tracker` for rows assigned to them where:
      - `Requested Start Date = TODAY()` and `Deployment Status` not `Completed/Cancelled` → **Go live today**.
      - `Brief Due Date = TODAY()` and `Brief Status = Not briefed` → **Brief today**.
    - Send an email or Chat message summarizing both lists in a simple table.
  - For manager:
    - Summarize: total `Go live today`, `Go live tomorrow`, `Briefs due today`, `Design checks today`, and `Delayed` items.
- **Design SLA check script** (can be combined with daily script):
  - For all tasks where `Design Expected Delivery Date = TODAY()` and `Assets Drive Link` is empty:
    - Email the assigned onsite owner with subject like "Check design status for [Task ID – Campaign Name]".
- **Snooze handling**:
  - Script hides snoozed items from daily email/reminders while `TODAY() < Snooze Until`.

All of this can be built incrementally: start with static views, then add automation once the structure is stable.

---

### 8. Example Process Flow (Visual)

```mermaid
flowchart LR
  subgraph intakeFlow [Request & Intake]
    commercialSheet[CommercialSheet]
    onsiteManager[OnsiteManager]
    masterTracker[MasterTracker]
    commercialSheet --> onsiteManager --> masterTracker
  end

  subgraph designFlow [Design Brief & Assets]
    masterTracker --> briefDue["BriefDueDateReached"]
    briefDue --> briefSent["BriefSent"]
    briefSent --> designTeam[DesignTeam]
    designTeam --> designSLA["DesignSLAElapsed"]
    designSLA --> checkDesign["CheckWithDesign"]
    checkDesign --> assetsReady["AssetsReady"]
    assetsReady --> driveLink["AssetsDriveLinkAdded"]
  end

  subgraph deployFlow [Deployment]
    driveLink --> deployReady["ReadyToDeploy"]
    deployReady --> goLiveToday["GoLiveToday"]
    goLiveToday --> live[Live]
    live --> completed[Completed]
  end

  subgraph exceptionsFlow [Exceptions]
    masterTracker --> adhoc[P0_Adhoc]
    masterTracker --> delayed[Delayed]
    delayed --> snooze[Snoozed]
    snooze --> masterTracker
  end
```



This diagram shows how a request flows from commercial into the tracker, through design, and into deployment, with exceptions looping via snooze.

---

### 9. Phased Implementation Plan

- **Phase 0 – Align on workflow (1 workshop)**
  - Walk management through this proposal and agree on:
    - Final list of columns/fields.
    - Exact SLA rules per asset type.
    - Ownership (who assigns tasks from commercial sheet, who maintains formulas, who runs scripts).
- **Phase 1 – Build the `Master Tracker` structure (1–2 days)**
  - Create the `Master Tracker` sheet with all columns and data validation (dropdowns for statuses, priorities, etc.).
  - Add formulas for `Design SLA`, `Brief Due Date`, `Design Expected Delivery Date`.
  - Set up initial conditional formatting (e.g., highlight `Brief Due Today`, `Go Live Today`, `Delayed`).
- **Phase 2 – Set up key views (1–2 days)**
  - Build `Manager Dashboard` tab with filtered/queried sections.
  - Build per-person filter views or `My Tasks` tabs.
  - Build `Design View` filter.
- **Phase 3 – Migrate existing tasks (2–3 days)**
  - Clean and migrate active rows from the three current sheets into the `Master Tracker`.
  - Backfill `Assigned Onsite Owner`, dates, and statuses where possible.
- **Phase 4 – Light automation (3–5 days)**
  - Implement Apps Script daily reminder emails/Chat messages.
  - Implement design SLA check reminders.
  - Implement snooze logic for delayed tasks.
- **Phase 5 – Review and optimize (ongoing)**
  - After 4–6 weeks, review:
    - Are deadlines still being missed? If yes, where is the gap (commercial, design, onsite)?
    - Are there any unnecessary columns or missing fields?
    - Adjust SLAs or reminder cadence as needed.

---

### 10. Benefits to Highlight for Upper Management

- **Clear accountability**: Every campaign has a named onsite owner, backup, and visible timestamps for each step.
- **Reduced missed deadlines**: Structured views + daily reminders dramatically reduce the chance of forgetting briefs or go-live dates.
- **Better use of design capacity**: Briefs are timed to design SLAs, avoiding both last-minute rush and overloading design too early.
- **Business continuity**: Anyone can open a task, see the Drive link and status, and take action if the primary owner is offline.
- **Data for decisions**: Management can see how many launches are delayed and why (stock, brand, design, onsite), and can address the real bottlenecks.
- **Scalable foundation**: The same structure can later be implemented as a simple internal tool or integrated with other systems, but delivers value immediately using tools the team already uses (Sheets & Drive).


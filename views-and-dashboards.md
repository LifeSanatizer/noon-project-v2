## Views & Dashboards for the Master Tracker

This file defines exactly how to build the key Google Sheets views described in the plan:

- `Manager Dashboard`
- `Onsite Daily View`
- `Design View`
- Optional `Reporting` tab

It assumes the main data lives in the `MasterTracker` sheet with the columns defined in `master-tracker-columns.md`.

---

## 1. Manager Dashboard

### 1.1 Sheet setup

- Create a new sheet/tab named `ManagerDashboard`.
- In cell `A1`, keep a small legend (optional); start actual tiles/lists below to keep it neat.

We will build:

- KPI tiles (today/tomorrow/7 days, briefs, design checks, delayed).
- Detailed tables for:
  - Go live today
  - Go live tomorrow
  - Go live next 7 days
  - Briefs due today
  - Overdue briefs
  - Design checks today
  - Delayed / at risk

> All formulas below assume the source data sheet is named `MasterTracker`. Adjust column letters to match your real sheet.

### 1.2 KPI tiles (counts)

Reserve a block, e.g. `B2:G4`, for KPI tiles with one formula per tile.

Example formulas (using `COUNTIFS`):

- **Go live today** (put in `B3`):

```text
=COUNTIFS(
  MasterTracker!$O:$O, TODAY(),                           /* RequestedStartDate */
  MasterTracker!$AA:$AA, "<>Completed",                   /* DeploymentStatus */
  MasterTracker!$AA:$AA, "<>Cancelled"
)
```

- **Go live tomorrow**:

```text
=COUNTIFS(
  MasterTracker!$O:$O, TODAY()+1,
  MasterTracker!$AA:$AA, "<>Completed",
  MasterTracker!$AA:$AA, "<>Cancelled"
)
```

- **Go live next 7 days**:

```text
=COUNTIFS(
  MasterTracker!$O:$O, ">"&TODAY()+1,
  MasterTracker!$O:$O, "<="&TODAY()+7,
  MasterTracker!$AA:$AA, "<>Completed",
  MasterTracker!$AA:$AA, "<>Cancelled"
)
```

- **Briefs due today**:

```text
=COUNTIFS(
  MasterTracker!$Q:$Q, TODAY(),                           /* BriefDueDate */
  MasterTracker!$R:$R, ""                                 /* BriefSentDate empty => Not briefed */
)
```

- **Design checks today**:

```text
=COUNTIFS(
  MasterTracker!$S:$S, TODAY(),                           /* DesignExpectedDate */
  MasterTracker!$V:$V, ""                                 /* FinalAssetsLink empty */
)
```

- **Delayed / on hold**:

```text
=COUNTIF(
  MasterTracker!$AA:$AA,
  "Delayed*"
)
```

Format each cell as a “tile” with a bold label above it.

### 1.3 Detailed sections (tables)

Below the KPI tiles, create labeled sections. Each section uses either a `FILTER` or `QUERY` pulling directly from `MasterTracker`.

#### 1.3.1 Go Live Today

- Header cell e.g. `A8`: `Go Live Today`.
- In `A9`, use:

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$O:$O = TODAY(),
  MasterTracker!$AA:$AA <> "Completed",
  MasterTracker!$AA:$AA <> "Cancelled"
)
```

#### 1.3.2 Go Live Tomorrow

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$O:$O = TODAY()+1,
  MasterTracker!$AA:$AA <> "Completed",
  MasterTracker!$AA:$AA <> "Cancelled"
)
```

#### 1.3.3 Go Live Next 7 Days

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$O:$O > TODAY()+1,
  MasterTracker!$O:$O <= TODAY()+7,
  MasterTracker!$AA:$AA <> "Completed",
  MasterTracker!$AA:$AA <> "Cancelled"
)
```

#### 1.3.4 Briefs Due Today

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$Q:$Q = TODAY(),   /* BriefDueDate */
  MasterTracker!$R:$R = ""         /* Not briefed yet */
)
```

#### 1.3.5 Overdue Briefs

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$Q:$Q < TODAY(),
  MasterTracker!$R:$R = ""
)
```

#### 1.3.6 Design Checks Today

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$S:$S = TODAY(),   /* DesignExpectedDate */
  MasterTracker!$V:$V = ""         /* FinalAssetsLink empty */
)
```

#### 1.3.7 Delayed / At Risk

```text
=FILTER(
  MasterTracker!A:AH,
  LEFT(MasterTracker!$AA:$AA,7) = "Delayed"
)
```

You can hide columns you don’t need in each view, or copy only selected columns using `CHOOSECOLS` if your version supports it.

---

## 2. Onsite Daily View

### 2.1 Option A – Filter views (no formulas)

Use built-in **Filter views** so each onsite user can click their own view without affecting others.

Steps:

1. On `MasterTracker`, turn on filter (Data → Create a filter).
2. Data → Filter views → Create new filter view.
3. Name the view `Onsite – [Name]`.
4. Apply filters:
   - `AssignedOwner` = `[Name]`.
   - Date and status conditions as needed.

Create two saved filter views per person if you want:

- `My Go Live Today`
  - `AssignedOwner = [Name]`
  - `RequestedStartDate = TODAY()`
  - `DeploymentStatus <> Completed/Cancelled`

- `My Brief Today`
  - `AssignedOwner = [Name]`
  - `BriefDueDate = TODAY()`
  - `BriefSentDate` is blank.

### 2.2 Option B – Separate `OnsiteDaily` tab (formula-based)

Create a new sheet `OnsiteDaily`. Use a dropdown in `B1` for the chosen user.

- In `A1`: `Selected Onsite Owner`.
- In `B1`: data validation dropdown referencing `OnsiteOwners` list.

#### 2.2.1 My Go Live Today table

Label in `A4`: `My Go Live Today`.

In `A5`:

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$Y:$Y = $B$1,        /* AssignedOwner */
  MasterTracker!$O:$O = TODAY(),     /* RequestedStartDate */
  MasterTracker!$AA:$AA <> "Completed",
  MasterTracker!$AA:$AA <> "Cancelled"
)
```

#### 2.2.2 My Brief Today table

Label in `A20`: `My Brief Today`.

In `A21`:

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$Y:$Y = $B$1,        /* AssignedOwner */
  MasterTracker!$Q:$Q = TODAY(),     /* BriefDueDate */
  MasterTracker!$R:$R = ""           /* Not briefed */
)
```

You can add similar `Upcoming` sections using date ranges if desired.

---

## 3. Design View

Create a new sheet `DesignView` for the design team or design POC.

### 3.1 Filtered list of active design work

In `A1`, label `Active design tasks`.

In `A2`:

```text
=FILTER(
  MasterTracker!A:AH,
  MasterTracker!$T:$T <> "Not needed",                         /* BriefStatus */
  MasterTracker!$R:$R <> "",                                   /* BriefSentDate => has been briefed */
  MasterTracker!$V:$V = ""                                     /* FinalAssetsLink empty => not delivered */
)
```

Optionally, sort by expected date:

```text
=SORT(
  FILTER(
    MasterTracker!A:AH,
    MasterTracker!$T:$T <> "Not needed",
    MasterTracker!$R:$R <> "",
    MasterTracker!$V:$V = ""
  ),
  MasterTracker!$S:$S, TRUE   /* sort by DesignExpectedDate ascending */
)
```

Hide columns that designers don’t care about (e.g., internal IDs) and keep:

- `TaskId`
- `CampaignName`
- `Brand`
- `Market`
- `RequestType`
- `AssetPackage`
- `DesignSLA_Days`
- `DesignExpectedDate`
- `AssignedOwner`
- `CommercialRequester`
- `BrandAssetLink`
- `BriefStatus`

---

## 4. Reporting View (optional)

Create a `Reporting` sheet for management KPIs.

### 4.1 On-time vs delayed launches

- In one area, calculate:

```text
/* Total completed launches */
=COUNTIF(MasterTracker!$AA:$AA, "Completed")

/* On-time launches: ActualGoLiveDate <= RequestedStartDate */
=COUNTIFS(
  MasterTracker!$AA:$AA, "Completed",
  MasterTracker!$Z:$Z, "<>""",             /* ActualGoLiveDate not empty */
  MasterTracker!$Z:$Z, "<="&MasterTracker!$O:$O
)
```

Then compute `% on time = OnTime / TotalCompleted`.

### 4.2 Average delay by cause

- Add helper columns or use `AVERAGEIFS` on:
  - `ActualGoLiveDate - RequestedStartDate`
  - Filtered by `DeploymentStatus` (Delayed – stock / brand / design / other).

Example (delay in days for stock issues, using a helper column `DelayDays` in MasterTracker):

```text
=AVERAGEIFS(
  MasterTracker!$AB:$AB,                /* DelayDays */
  MasterTracker!$AA:$AA, "Delayed – stock"
)
```

Where `DelayDays` might be:

```text
=IF(OR($O2="", $Z2=""), "", $Z2 - $O2)
```

### 4.3 Workload per onsite member

- Use a pivot table:
  - Rows: `AssignedOwner`
  - Columns: `RequestType`
  - Values: `COUNT` of `TaskId`
  - Filter: only include active statuses (exclude Completed/Cancelled).

This gives an at-a-glance workload breakdown per onsite person.

---

With `MasterTracker`, `ManagerDashboard`, `OnsiteDaily`, `DesignView`, and `Reporting` set up as above, the spreadsheet-based side of the plan is fully implementable and matches the behaviours described in your high-level document.


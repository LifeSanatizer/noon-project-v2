var PLANNER_EVENT_HEADERS = [
  "eventId",
  "parentEventId",
  "title",
  "plannerType",
  "market",
  "slotLabel",
  "pocUserId",
  "sourceTaskId",
  "startDate",
  "endDate",
  "startTime",
  "endTime",
  "timeZone",
  "status",
  "priority",
  "note",
  "displayMode",
  "phaseLabel",
  "isAllDay",
  "updatedAtIso",
];

var AVAILABILITY_ENTRY_HEADERS = [
  "entryId",
  "userId",
  "entryType",
  "startDate",
  "endDate",
  "note",
  "approvalStatus",
  "market",
  "updatedAtIso",
];

function ensureCalendarSchema_(payload) {
  var config = getConfig_();
  var plannerHeaders = (payload && payload.plannerEventHeaders) || PLANNER_EVENT_HEADERS;
  var availabilityHeaders = (payload && payload.availabilityEntryHeaders) || AVAILABILITY_ENTRY_HEADERS;

  ensureSheetHeaders_(config.sheetNames.plannerEvents, plannerHeaders);
  ensureSheetHeaders_(config.sheetNames.availabilityEntries, availabilityHeaders);
  rebuildCalendarViews_();

  return { ok: true };
}

function appendPlannerEvent_(event) {
  appendRecord_("plannerEvents", PLANNER_EVENT_HEADERS, event);
  rebuildCalendarViews_();
  return { ok: true };
}

function updatePlannerEvent_(event, expectedUpdatedAtIso) {
  updateRecordById_("plannerEvents", PLANNER_EVENT_HEADERS, "eventId", event.eventId, event, expectedUpdatedAtIso);
  rebuildCalendarViews_();
  return { ok: true };
}

function deletePlannerEvent_(eventId, expectedUpdatedAtIso) {
  deleteRecordById_("plannerEvents", "eventId", eventId, expectedUpdatedAtIso);
  rebuildCalendarViews_();
  return { ok: true };
}

function appendAvailabilityEntry_(entry) {
  appendRecord_("availabilityEntries", AVAILABILITY_ENTRY_HEADERS, entry);
  rebuildCalendarViews_();
  return { ok: true };
}

function updateAvailabilityEntry_(entry, expectedUpdatedAtIso) {
  updateRecordById_("availabilityEntries", AVAILABILITY_ENTRY_HEADERS, "entryId", entry.entryId, entry, expectedUpdatedAtIso);
  rebuildCalendarViews_();
  return { ok: true };
}

function deleteAvailabilityEntry_(entryId, expectedUpdatedAtIso) {
  deleteRecordById_("availabilityEntries", "entryId", entryId, expectedUpdatedAtIso);
  rebuildCalendarViews_();
  return { ok: true };
}

function rebuildCalendarViews_() {
  var config = getConfig_();
  var plannerEvents = readRows_("plannerEvents", true);
  var availabilityEntries = readRows_("availabilityEntries", true);
  var users = readRows_("users", true);

  buildCalendarHomeSheet_(config.sheetNames.plannerHome, plannerEvents, availabilityEntries);
  buildPlannerSheet_(config.sheetNames.plannerQ2, plannerEvents, users, "Q2_HW");
  buildPlannerSheet_(config.sheetNames.plannerP1, plannerEvents, users, "P1");
  buildPlannerSheet_(config.sheetNames.plannerTopical, plannerEvents, users, "TOPICAL");
  buildAvailabilityMonthSheet_(config.sheetNames.availabilityMonth, availabilityEntries, users);
  buildAvailabilityHolidaySheet_(config.sheetNames.availabilityHolidays, availabilityEntries, users);
  buildCoverageImpactSheet_(config.sheetNames.coverageImpact, plannerEvents, availabilityEntries, users);

  return { ok: true };
}

function buildCalendarHomeSheet_(sheetName, plannerEvents, availabilityEntries) {
  var sheet = getOrCreateSheet_(sheetName);
  sheet.clear();
  sheet.getRange(1, 1).setValue("Calendar Home");
  sheet.getRange(2, 1).setValue("Generated automatically from PlannerEventsRaw and AvailabilityRaw.");
  sheet.getRange(4, 1, 4, 2).setValues([
    ["Last rebuild", new Date().toISOString()],
    ["Planner events", plannerEvents.length],
    ["Availability entries", availabilityEntries.length],
    ["Editable tabs", "PlannerEventsRaw, AvailabilityRaw"],
  ]);
  styleTitleRange_(sheet.getRange(1, 1, 1, 2));
  styleHeaderRange_(sheet.getRange(4, 1, 1, 2));
  sheet.autoResizeColumns(1, 2);
}

function buildPlannerSheet_(sheetName, plannerEvents, users, plannerType) {
  var sheet = getOrCreateSheet_(sheetName);
  sheet.clear();
  var events = plannerEvents.filter(function (event) {
    return String(event.plannerType || "") === plannerType;
  });
  var userMap = getUserMap_(users);
  var monthKeys = collectMonthKeysForEvents_(events);
  var row = 1;

  sheet.getRange(row, 1).setValue(plannerType.replace(/_/g, " ") + " planner");
  styleTitleRange_(sheet.getRange(row, 1, 1, 8));
  row += 2;

  if (events.length === 0) {
    sheet.getRange(row, 1).setValue("No events found.");
    return;
  }

  monthKeys.forEach(function (monthKey) {
    var days = buildMonthDaysForKey_(monthKey);
    var header = ["Campaign", "Phase / Slot", "POC"].concat(
      days.map(function (day) {
        return formatDayLabel_(day);
      }),
    );
    sheet.getRange(row, 1).setValue(formatMonthLabel_(monthKey));
    styleSectionLabelRange_(sheet.getRange(row, 1, 1, header.length));
    row += 1;
    sheet.getRange(row, 1, 1, header.length).setValues([header]);
    styleHeaderRange_(sheet.getRange(row, 1, 1, header.length));
    row += 1;

    events
      .filter(function (event) {
        return eventOverlapsMonth_(event, monthKey);
      })
      .sort(function (left, right) {
        return String(left.startDate || "").localeCompare(String(right.startDate || ""));
      })
      .forEach(function (event) {
        var values = [
          event.title || "",
          event.phaseLabel || event.slotLabel || "",
          userMap[event.pocUserId] || event.pocUserId || "Unassigned",
        ].concat(days.map(function () {
          return "";
        }));
        sheet.getRange(row, 1, 1, values.length).setValues([values]);

        days.forEach(function (day, index) {
          if (String(event.startDate || "") <= day && getEventEndDate_(event) >= day) {
            var cell = sheet.getRange(row, 4 + index);
            cell.setBackground(getPlannerColor_(event));
            if (String(event.startDate || "") === day) {
              cell.setValue(event.phaseLabel || event.slotLabel || event.title || "Event");
            }
          }
        });
        row += 1;
      });

    row += 2;
  });

  sheet.setFrozenRows(2);
  sheet.autoResizeColumns(1, 3);
}

function buildAvailabilityMonthSheet_(sheetName, availabilityEntries, users) {
  var sheet = getOrCreateSheet_(sheetName);
  sheet.clear();
  var monthKeys = collectMonthKeysForAvailability_(availabilityEntries);
  var row = 1;

  sheet.getRange(row, 1).setValue("Availability Month View");
  styleTitleRange_(sheet.getRange(row, 1, 1, 10));
  row += 2;

  monthKeys.forEach(function (monthKey) {
    var days = buildMonthDaysForKey_(monthKey);
    var header = ["Team member"].concat(
      days.map(function (day) {
        return formatDayLabel_(day);
      }),
    );
    sheet.getRange(row, 1).setValue(formatMonthLabel_(monthKey));
    styleSectionLabelRange_(sheet.getRange(row, 1, 1, header.length));
    row += 1;
    sheet.getRange(row, 1, 1, header.length).setValues([header]);
    styleHeaderRange_(sheet.getRange(row, 1, 1, header.length));
    row += 1;

    users.forEach(function (user) {
      var values = [user.name || user.userId || ""];
      days.forEach(function (day) {
        var matchingEntry = availabilityEntries.find(function (entry) {
          return String(entry.userId || "") === String(user.userId || "") && String(entry.startDate || "") <= day && String(entry.endDate || "") >= day;
        });
        values.push(matchingEntry ? formatAvailabilityLabel_(matchingEntry) : "");
      });
      sheet.getRange(row, 1, 1, values.length).setValues([values]);
      days.forEach(function (day, index) {
        var matchingEntry = availabilityEntries.find(function (entry) {
          return String(entry.userId || "") === String(user.userId || "") && String(entry.startDate || "") <= day && String(entry.endDate || "") >= day;
        });
        if (matchingEntry) {
          sheet.getRange(row, 2 + index).setBackground(getAvailabilityColor_(matchingEntry));
        }
      });
      row += 1;
    });

    row += 2;
  });

  sheet.setFrozenRows(2);
  sheet.autoResizeColumns(1, 1);
}

function buildAvailabilityHolidaySheet_(sheetName, availabilityEntries, users) {
  var sheet = getOrCreateSheet_(sheetName);
  var userMap = getUserMap_(users);
  sheet.clear();
  var headers = ["User", "Type", "Start", "End", "Approval", "Note"];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  styleHeaderRange_(sheet.getRange(1, 1, 1, headers.length));
  var rows = availabilityEntries
    .slice()
    .sort(function (left, right) {
      return String(left.startDate || "").localeCompare(String(right.startDate || ""));
    })
    .map(function (entry) {
      return [
        userMap[entry.userId] || entry.userId || "",
        formatAvailabilityLabel_(entry),
        entry.startDate || "",
        entry.endDate || "",
        entry.approvalStatus || "",
        entry.note || "",
      ];
    });
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
  sheet.autoResizeColumns(1, headers.length);
}

function buildCoverageImpactSheet_(sheetName, plannerEvents, availabilityEntries, users) {
  var sheet = getOrCreateSheet_(sheetName);
  var userMap = getUserMap_(users);
  sheet.clear();
  var headers = ["Campaign", "Planner", "Owner", "Start", "End", "Conflict", "Note"];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  styleHeaderRange_(sheet.getRange(1, 1, 1, headers.length));

  var rows = [];
  plannerEvents.forEach(function (event) {
    if (!event.pocUserId) return;
    availabilityEntries.forEach(function (entry) {
      if (String(entry.userId || "") !== String(event.pocUserId || "")) return;
      if (String(entry.startDate || "") <= getEventEndDate_(event) && String(entry.endDate || "") >= String(event.startDate || "")) {
        rows.push([
          event.title || "",
          String(event.plannerType || "").replace(/_/g, " "),
          userMap[event.pocUserId] || event.pocUserId || "",
          event.startDate || "",
          getEventEndDate_(event),
          formatAvailabilityLabel_(entry),
          entry.note || "",
        ]);
      }
    });
  });

  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
  sheet.autoResizeColumns(1, headers.length);
}

function collectMonthKeysForEvents_(events) {
  var keys = {};
  (events || []).forEach(function (event) {
    if (!event.startDate || !getEventEndDate_(event)) return;
    var cursor = String(event.startDate).slice(0, 7);
    var end = String(getEventEndDate_(event)).slice(0, 7);
    keys[cursor] = true;
    while (cursor < end) {
      cursor = incrementMonthKey_(cursor);
      keys[cursor] = true;
    }
  });
  var values = Object.keys(keys).sort();
  if (values.length === 0) {
    values.push(formatMonthKey_(new Date()));
  }
  return values;
}

function collectMonthKeysForAvailability_(entries) {
  var keys = {};
  (entries || []).forEach(function (entry) {
    if (entry.startDate) {
      keys[String(entry.startDate).slice(0, 7)] = true;
    }
  });
  var values = Object.keys(keys).sort();
  if (values.length === 0) {
    values.push(formatMonthKey_(new Date()));
  }
  return values.slice(0, 4);
}

function buildMonthDaysForKey_(monthKey) {
  var parts = String(monthKey).split("-");
  var year = Number(parts[0]);
  var month = Number(parts[1]);
  var lastDay = new Date(year, month, 0).getDate();
  var values = [];
  for (var day = 1; day <= lastDay; day += 1) {
    values.push(monthKey + "-" + (day < 10 ? "0" + day : day));
  }
  return values;
}

function eventOverlapsMonth_(event, monthKey) {
  var monthDays = buildMonthDaysForKey_(monthKey);
  var monthStart = monthDays[0];
  var monthEnd = monthDays[monthDays.length - 1];
  return String(event.startDate || "") <= monthEnd && getEventEndDate_(event) >= monthStart;
}

function getEventEndDate_(event) {
  return String(event.endDate || event.startDate || "");
}

function getUserMap_(users) {
  return (users || []).reduce(function (record, user) {
    record[String(user.userId || "")] = String(user.name || user.userId || "");
    return record;
  }, {});
}

function getPlannerColor_(event) {
  if (String(event.priority || "") === "P0") return "#f7768e";
  if (String(event.status || "") === "blocked") return "#d9534f";
  if (String(event.status || "") === "tentative") return "#e0af68";
  if (String(event.status || "") === "open_slot") return "#7aa2f7";
  return "#9ece6a";
}

function getAvailabilityColor_(entry) {
  var type = String(entry.entryType || "");
  if (type === "annual_leave" || type === "sick_leave" || type === "out_of_office" || type === "public_holiday") return "#f7768e";
  if (type === "comp_off" || type === "weekend_shift") return "#e0af68";
  if (type === "birthday") return "#7dcfff";
  return "#9ece6a";
}

function formatAvailabilityLabel_(entry) {
  return String(entry.entryType || "").replace(/_/g, " ");
}

function formatDayLabel_(day) {
  var date = new Date(day + "T12:00:00");
  return Utilities.formatDate(date, Session.getScriptTimeZone(), "dd MMM");
}

function formatMonthLabel_(monthKey) {
  var date = new Date(monthKey + "-01T12:00:00");
  return Utilities.formatDate(date, Session.getScriptTimeZone(), "MMMM yyyy");
}

function formatMonthKey_(date) {
  return Utilities.formatDate(date, Session.getScriptTimeZone(), "yyyy-MM");
}

function incrementMonthKey_(monthKey) {
  var date = new Date(monthKey + "-01T12:00:00");
  date.setMonth(date.getMonth() + 1);
  return formatMonthKey_(date);
}

function styleTitleRange_(range) {
  range.setFontWeight("bold").setBackground("#1f2335").setFontColor("#e5e9f0").setFontSize(13);
}

function styleSectionLabelRange_(range) {
  range.setFontWeight("bold").setBackground("#2d3348").setFontColor("#e5e9f0");
}

function styleHeaderRange_(range) {
  range.setFontWeight("bold").setBackground("#414868").setFontColor("#e5e9f0");
}

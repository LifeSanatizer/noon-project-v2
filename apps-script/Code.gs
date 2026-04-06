var TASK_HEADERS = [
  "taskId",
  "campaignName",
  "brand",
  "category",
  "requestType",
  "market",
  "commercialRequester",
  "commercialReference",
  "priority",
  "workflowStatus",
  "assignedOwner",
  "backupOwner",
  "requestDate",
  "requestedStartDate",
  "requestedEndDate",
  "designType",
  "designSlaDays",
  "briefDueDate",
  "briefStatus",
  "briefSentDate",
  "designExpectedDate",
  "designOwner",
  "designCheckStatus",
  "brandAssetsLink",
  "finalAssetsLink",
  "additionalDriveLink",
  "assetsReady",
  "deploymentStatus",
  "deploymentPlatforms",
  "actualGoLiveDate",
  "actualEndDate",
  "snoozeUntil",
  "notes",
  "lastUpdatedBy",
  "lastUpdatedOn",
  "updatedAtIso",
];

var USER_HEADERS = [
  "userId",
  "name",
  "email",
  "role",
  "market",
  "timeZone",
  "availabilityStatus",
  "outUntil",
  "availabilityNote",
  "isActive",
  "phone",
  "avatarUrl",
  "updatedAtIso",
];

var ACTIVITY_HEADERS = [
  "activityId",
  "entityType",
  "entityId",
  "entityLabel",
  "action",
  "actor",
  "source",
  "summary",
  "businessDate",
  "businessTime",
  "loggedAtIso",
  "changedFields",
];

function doGet() {
  return jsonResponse_({
    ok: true,
    data: {
      message: "Noon Apps Script bridge is deployed. Use POST requests from the app.",
    },
  });
}

function doPost(e) {
  try {
    var body = parseJsonBody_(e);
    validateSecret_(body.secret);

    var action = String(body.action || "");
    var payload = body.payload || {};

    if (action === "health") return jsonResponse_({ ok: true, data: getHealth_() });
    if (action === "ensureSchema") return jsonResponse_({ ok: true, data: ensureSchema_(payload) });
    if (action === "readTasks") return jsonResponse_({ ok: true, data: { rows: readRows_("tasks") } });
    if (action === "readUsers") return jsonResponse_({ ok: true, data: { rows: readRows_("users") } });
    if (action === "readActivity") return jsonResponse_({ ok: true, data: { rows: readRows_("activity", true, payload.limit) } });
    if (action === "appendTask") return jsonResponse_({ ok: true, data: appendTask_(payload.task) });
    if (action === "updateTask") return jsonResponse_({ ok: true, data: updateTask_(payload.task, payload.expectedUpdatedAtIso) });
    if (action === "deleteTask") return jsonResponse_({ ok: true, data: deleteTask_(payload.taskId, payload.expectedUpdatedAtIso) });
    if (action === "appendUser") return jsonResponse_({ ok: true, data: appendUser_(payload.user) });
    if (action === "updateUser") return jsonResponse_({ ok: true, data: updateUser_(payload.user, payload.expectedUpdatedAtIso) });
    if (action === "deleteUser") return jsonResponse_({ ok: true, data: deleteUser_(payload.userId, payload.expectedUpdatedAtIso) });
    if (action === "appendActivity") return jsonResponse_({ ok: true, data: appendActivity_(payload.entry) });
    if (action === "archiveActivity") return jsonResponse_({ ok: true, data: archiveActivity_() });
    if (action === "ensureCalendarSchema") return jsonResponse_({ ok: true, data: ensureCalendarSchema_(payload) });
    if (action === "readPlannerEvents") return jsonResponse_({ ok: true, data: { rows: readRows_("plannerEvents", true) } });
    if (action === "appendPlannerEvent") return jsonResponse_({ ok: true, data: appendPlannerEvent_(payload.event) });
    if (action === "updatePlannerEvent") return jsonResponse_({ ok: true, data: updatePlannerEvent_(payload.event, payload.expectedUpdatedAtIso) });
    if (action === "deletePlannerEvent") return jsonResponse_({ ok: true, data: deletePlannerEvent_(payload.eventId, payload.expectedUpdatedAtIso) });
    if (action === "readAvailabilityEntries") return jsonResponse_({ ok: true, data: { rows: readRows_("availabilityEntries", true) } });
    if (action === "appendAvailabilityEntry") return jsonResponse_({ ok: true, data: appendAvailabilityEntry_(payload.entry) });
    if (action === "updateAvailabilityEntry") return jsonResponse_({ ok: true, data: updateAvailabilityEntry_(payload.entry, payload.expectedUpdatedAtIso) });
    if (action === "deleteAvailabilityEntry") return jsonResponse_({ ok: true, data: deleteAvailabilityEntry_(payload.entryId, payload.expectedUpdatedAtIso) });
    if (action === "rebuildCalendarViews") return jsonResponse_({ ok: true, data: rebuildCalendarViews_() });

    throw appError_("UNKNOWN_ACTION", "Unknown Apps Script action.", 400);
  } catch (error) {
    return jsonResponse_({
      ok: false,
      error: serializeError_(error),
    });
  }
}

function installActivityArchiveTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  var exists = triggers.some(function (trigger) {
    return trigger.getHandlerFunction() === "runScheduledActivityArchive";
  });
  if (!exists) {
    ScriptApp.newTrigger("runScheduledActivityArchive").timeBased().everyDays(1).atHour(3).create();
  }
}

function runScheduledActivityArchive() {
  archiveActivity_();
}

function ensureSchema_(payload) {
  var config = getConfig_();
  var taskHeaders = (payload && payload.taskHeaders) || TASK_HEADERS;
  var userHeaders = (payload && payload.userHeaders) || USER_HEADERS;
  var activityHeaders = (payload && payload.activityHeaders) || ACTIVITY_HEADERS;

  ensureSheetHeaders_(config.sheetNames.tasks, taskHeaders);
  ensureSheetHeaders_(config.sheetNames.users, userHeaders);
  ensureSheetHeaders_(config.sheetNames.activity, activityHeaders);

  return getHealth_();
}

function getHealth_() {
  var config = getConfig_();
  var spreadsheet = getSpreadsheet_();

  return {
    mode: "apps-script",
    spreadsheetReachable: Boolean(spreadsheet),
    sheets: {
      tasks: sheetExists_(config.sheetNames.tasks),
      users: sheetExists_(config.sheetNames.users),
      activity: sheetExists_(config.sheetNames.activity),
    },
    sheetNames: config.sheetNames,
    retentionDays: config.activityRetentionDays,
  };
}

function appendTask_(task) {
  appendRecord_("tasks", TASK_HEADERS, task);
  return { ok: true };
}

function updateTask_(task, expectedUpdatedAtIso) {
  updateRecordById_("tasks", TASK_HEADERS, "taskId", task.taskId, task, expectedUpdatedAtIso);
  return { ok: true };
}

function deleteTask_(taskId, expectedUpdatedAtIso) {
  deleteRecordById_("tasks", "taskId", taskId, expectedUpdatedAtIso);
  return { ok: true };
}

function appendUser_(user) {
  appendRecord_("users", USER_HEADERS, user);
  return { ok: true };
}

function updateUser_(user, expectedUpdatedAtIso) {
  updateRecordById_("users", USER_HEADERS, "userId", user.userId, user, expectedUpdatedAtIso);
  return { ok: true };
}

function deleteUser_(userId, expectedUpdatedAtIso) {
  deleteRecordById_("users", "userId", userId, expectedUpdatedAtIso);
  return { ok: true };
}

function appendActivity_(entry) {
  appendRecord_("activity", ACTIVITY_HEADERS, entry);
  return { ok: true };
}

function archiveActivity_() {
  var config = getConfig_();
  var sheetName = config.sheetNames.activity;
  if (!sheetExists_(sheetName)) {
    return { archivedRows: 0, archiveSheetName: "" };
  }

  var rows = getSheet_(sheetName).getDataRange().getValues();
  if (rows.length <= 1) {
    return { archivedRows: 0, archiveSheetName: "" };
  }

  var headers = rows[0];
  var businessDateIndex = headers.indexOf("businessDate");
  if (businessDateIndex === -1) {
    throw appError_("INVALID_SCHEMA", "Activity sheet is missing the businessDate column.", 500);
  }

  var cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - config.activityRetentionDays);
  cutoff.setHours(0, 0, 0, 0);

  var staleRows = [];
  var keepRows = [headers];

  rows.slice(1).forEach(function (row) {
    var businessDate = parseBusinessDate_(row[businessDateIndex]);
    if (businessDate && businessDate < cutoff) {
      staleRows.push(row);
    } else {
      keepRows.push(row);
    }
  });

  if (staleRows.length === 0) {
    return { archivedRows: 0, archiveSheetName: "" };
  }

  var archiveSheetName = getArchiveSheetName_();
  ensureSheetHeaders_(archiveSheetName, headers);
  var archiveSheet = getSheet_(archiveSheetName);
  archiveSheet.getRange(archiveSheet.getLastRow() + 1, 1, staleRows.length, headers.length).setValues(staleRows);

  var activitySheet = getSheet_(sheetName);
  activitySheet.clearContents();
  activitySheet.getRange(1, 1, keepRows.length, headers.length).setValues(keepRows);

  return {
    archivedRows: staleRows.length,
    archiveSheetName: archiveSheetName,
  };
}

function readRows_(kind, allowMissing, limit) {
  var config = getConfig_();
  var sheetName = config.sheetNames[kind];
  if (allowMissing && !sheetExists_(sheetName)) {
    return [];
  }

  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  var lastColumn = sheet.getLastColumn();
  if (lastRow === 0 || lastColumn === 0) {
    return [];
  }

  if (limit && Number(limit) > 0 && lastRow > 1) {
    var headerRow = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
    var rowCount = Math.min(Number(limit), lastRow - 1);
    var startRow = lastRow - rowCount + 1;
    var bodyRows = sheet.getRange(startRow, 1, rowCount, lastColumn).getValues();
    return rowsToObjects_([headerRow].concat(bodyRows));
  }

  return rowsToObjects_(sheet.getDataRange().getValues());
}

function appendRecord_(kind, headers, record) {
  ensureSheetHeaders_(getConfig_().sheetNames[kind], headers);
  var sheet = getSheet_(getConfig_().sheetNames[kind]);
  sheet.appendRow(
    headers.map(function (header) {
      return stringifyValue_(record[header]);
    }),
  );
}

function updateRecordById_(kind, headers, idHeader, idValue, record, expectedUpdatedAtIso) {
  var sheet = getSheet_(getConfig_().sheetNames[kind]);
  var match = findSingleRowMatch_(sheet, idHeader, idValue);
  var updatedAtIsoIndex = match.headerIndexes.updatedAtIso;
  var currentUpdatedAtIso =
    updatedAtIsoIndex === undefined || match.rowValues[updatedAtIsoIndex] === undefined || match.rowValues[updatedAtIsoIndex] === null
      ? ""
      : String(match.rowValues[updatedAtIsoIndex]);

  if (expectedUpdatedAtIso && currentUpdatedAtIso && currentUpdatedAtIso !== expectedUpdatedAtIso) {
    throw appError_("WRITE_CONFLICT", "Record " + idValue + " was updated by another session.", 409);
  }

  sheet
    .getRange(match.rowNumber, 1, 1, headers.length)
    .setValues([
      headers.map(function (header) {
        return stringifyValue_(record[header]);
      }),
    ]);
}

function deleteRecordById_(kind, idHeader, idValue, expectedUpdatedAtIso) {
  var sheet = getSheet_(getConfig_().sheetNames[kind]);
  var match = findSingleRowMatch_(sheet, idHeader, idValue);
  var updatedAtIsoIndex = match.headerIndexes.updatedAtIso;
  var currentUpdatedAtIso =
    updatedAtIsoIndex === undefined || match.rowValues[updatedAtIsoIndex] === undefined || match.rowValues[updatedAtIsoIndex] === null
      ? ""
      : String(match.rowValues[updatedAtIsoIndex]);

  if (expectedUpdatedAtIso && currentUpdatedAtIso && currentUpdatedAtIso !== expectedUpdatedAtIso) {
    throw appError_("WRITE_CONFLICT", "Record " + idValue + " was updated by another session.", 409);
  }

  sheet.deleteRow(match.rowNumber);
}

function findSingleRowMatch_(sheet, idHeader, idValue) {
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var headerIndexes = getHeaderIndexes_(headers);
  if (headerIndexes[idHeader] === undefined) {
    throw appError_("INVALID_SCHEMA", "Missing id column " + idHeader + ".", 500);
  }

  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    throw appError_("NOT_FOUND", "Record " + idValue + " not found.", 404);
  }

  var finder = sheet
    .getRange(2, headerIndexes[idHeader] + 1, lastRow - 1, 1)
    .createTextFinder(String(idValue))
    .matchEntireCell(true);
  var matches = finder.findAll();

  if (matches.length === 0) {
    throw appError_("NOT_FOUND", "Record " + idValue + " not found.", 404);
  }

  if (matches.length > 1) {
    throw appError_("DUPLICATE_ROW", "Duplicate " + idHeader + " values were found.", 409);
  }

  var rowNumber = matches[0].getRow();
  var rowValues = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
  return {
    rowNumber: rowNumber,
    rowValues: rowValues,
    headerIndexes: headerIndexes,
  };
}

function getHeaderIndexes_(headers) {
  return headers.reduce(function (record, header, index) {
    if (header) {
      record[String(header)] = index;
    }
    return record;
  }, {});
}

function ensureSheetHeaders_(sheetName, headers) {
  var sheet = getOrCreateSheet_(sheetName);
  var lastRow = sheet.getLastRow();

  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    return;
  }

  var currentHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)).getValues()[0];
  var missingHeaders = headers.filter(function (header) {
    return currentHeaders.indexOf(header) === -1;
  });

  if (missingHeaders.length === 0) return;

  var mergedHeaders = currentHeaders.filter(Boolean).concat(missingHeaders);
  sheet.getRange(1, 1, 1, mergedHeaders.length).setValues([mergedHeaders]);
}

function getSpreadsheet_() {
  var spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (spreadsheetId) {
    return SpreadsheetApp.openById(spreadsheetId);
  }

  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw appError_("MISSING_SPREADSHEET", "No spreadsheet is bound to this Apps Script project.", 500);
  }

  return active;
}

function getSheet_(sheetName) {
  var sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) {
    throw appError_("MISSING_SHEET", "Missing sheet " + sheetName + ".", 404);
  }
  return sheet;
}

function getOrCreateSheet_(sheetName) {
  var spreadsheet = getSpreadsheet_();
  return spreadsheet.getSheetByName(sheetName) || spreadsheet.insertSheet(sheetName);
}

function sheetExists_(sheetName) {
  return Boolean(getSpreadsheet_().getSheetByName(sheetName));
}

function rowsToObjects_(rows) {
  var headerRow = rows[0] || [];
  return rows.slice(1).map(function (row) {
    return headerRow.reduce(function (record, header, index) {
      record[header] = row[index] === undefined || row[index] === null ? "" : String(row[index]);
      return record;
    }, {});
  });
}

function stringifyValue_(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function parseJsonBody_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw appError_("INVALID_REQUEST", "Missing request body.", 400);
  }

  try {
    return JSON.parse(e.postData.contents);
  } catch (error) {
    throw appError_("INVALID_JSON", "Could not parse JSON request body.", 400);
  }
}

function validateSecret_(secret) {
  var expected = PropertiesService.getScriptProperties().getProperty("APP_SHARED_SECRET");
  if (!expected) {
    throw appError_("MISSING_SECRET", "APP_SHARED_SECRET is not configured in Script Properties.", 500);
  }

  if (!secret || String(secret) !== expected) {
    throw appError_("FORBIDDEN", "Invalid app bridge secret.", 403);
  }
}

function getConfig_() {
  var properties = PropertiesService.getScriptProperties();
  return {
    sheetNames: {
      tasks: properties.getProperty("TASKS_SHEET_NAME") || "Tasks",
      users: properties.getProperty("USERS_SHEET_NAME") || "Users",
      activity: properties.getProperty("ACTIVITY_SHEET_NAME") || "Activity",
      plannerEvents: properties.getProperty("PLANNER_EVENTS_SHEET_NAME") || "PlannerEventsRaw",
      availabilityEntries: properties.getProperty("AVAILABILITY_ENTRIES_SHEET_NAME") || "AvailabilityRaw",
      plannerHome: properties.getProperty("PLANNER_HOME_SHEET_NAME") || "Planner_Home",
      plannerQ2: properties.getProperty("PLANNER_Q2_SHEET_NAME") || "Planner_Q2_HW",
      plannerP1: properties.getProperty("PLANNER_P1_SHEET_NAME") || "Planner_P1",
      plannerTopical: properties.getProperty("PLANNER_TOPICAL_SHEET_NAME") || "Planner_Topical",
      availabilityMonth: properties.getProperty("AVAILABILITY_MONTH_SHEET_NAME") || "Availability_Month",
      availabilityHolidays: properties.getProperty("AVAILABILITY_HOLIDAYS_SHEET_NAME") || "Availability_Holidays",
      coverageImpact: properties.getProperty("COVERAGE_IMPACT_SHEET_NAME") || "Coverage_Impact",
    },
    activityRetentionDays: Number(properties.getProperty("ACTIVITY_RETENTION_DAYS") || 120),
  };
}

function getArchiveSheetName_() {
  var now = new Date();
  var quarter = Math.floor(now.getMonth() / 3) + 1;
  return "Activity_Archive_" + now.getFullYear() + "_Q" + quarter;
}

function parseBusinessDate_(value) {
  if (!value) return null;
  var parts = String(value).split("-");
  if (parts.length !== 3) return null;
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

function appError_(code, message, status) {
  var error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function serializeError_(error) {
  return {
    code: error && error.code ? error.code : "APPS_SCRIPT_ERROR",
    message: error && error.message ? error.message : "Unexpected Apps Script error.",
    status: error && error.status ? error.status : 500,
  };
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

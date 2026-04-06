import { z } from "zod";
import {
  availabilityApprovalStatuses,
  availabilityEntryTypes,
  calendarDisplayModes,
  calendarEventStatuses,
  calendarPlannerTypes,
} from "@/lib/calendar-types";
import { markets, priorities } from "@/lib/types";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

function optionalTrimmedString(max = 500) {
  return z.string().trim().max(max).default("");
}

function optionalDateString() {
  return z
    .string()
    .trim()
    .refine((value) => value === "" || isoDateRegex.test(value), "Use YYYY-MM-DD for dates.")
    .default("");
}

function optionalTimeString() {
  return z
    .string()
    .trim()
    .refine((value) => value === "" || timeRegex.test(value), "Use HH:mm for times.")
    .default("");
}

const calendarEventShape = {
  parentEventId: optionalTrimmedString(80),
  title: z.string().trim().min(1, "Title is required.").max(120),
  plannerType: z.enum(calendarPlannerTypes),
  market: z.enum(markets),
  slotLabel: optionalTrimmedString(120),
  pocUserId: optionalTrimmedString(80),
  sourceTaskId: optionalTrimmedString(80),
  startDate: optionalDateString(),
  endDate: optionalDateString(),
  startTime: optionalTimeString(),
  endTime: optionalTimeString(),
  timeZone: optionalTrimmedString(80),
  status: z.enum(calendarEventStatuses).default("confirmed"),
  priority: z.enum(priorities).default("P2"),
  note: optionalTrimmedString(1000),
  displayMode: z.enum(calendarDisplayModes).default("date_range"),
  phaseLabel: optionalTrimmedString(80),
  isAllDay: z.boolean().default(true),
};

export const calendarEventCreateSchema = z.object(calendarEventShape).superRefine((input, context) => {
  if (!input.startDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Start date is required.",
      path: ["startDate"],
    });
  }

  if (!input.endDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "End date is required.",
      path: ["endDate"],
    });
  }

  if (input.startDate && input.endDate && input.endDate < input.startDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "End date cannot be before start date.",
      path: ["endDate"],
    });
  }

  if (!input.isAllDay && !input.startTime) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Start time is required for timed events.",
      path: ["startTime"],
    });
  }

  if (!input.isAllDay && !input.endTime) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "End time is required for timed events.",
      path: ["endTime"],
    });
  }
});

export const calendarEventUpdateSchema = z.object(calendarEventShape).partial();

const availabilityEntryShape = {
  userId: z.string().trim().min(1, "User is required.").max(80),
  entryType: z.enum(availabilityEntryTypes),
  startDate: optionalDateString(),
  endDate: optionalDateString(),
  note: optionalTrimmedString(500),
  approvalStatus: z.enum(availabilityApprovalStatuses).default("approved"),
  market: optionalTrimmedString(40),
};

export const availabilityEntryCreateSchema = z.object(availabilityEntryShape).superRefine((input, context) => {
  if (!input.startDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Start date is required.",
      path: ["startDate"],
    });
  }

  if (!input.endDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "End date is required.",
      path: ["endDate"],
    });
  }

  if (input.startDate && input.endDate && input.endDate < input.startDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "End date cannot be before start date.",
      path: ["endDate"],
    });
  }
});

export const availabilityEntryUpdateSchema = z.object(availabilityEntryShape).partial();

export function getCalendarValidationErrorMessage(error: z.ZodError) {
  return error.issues[0]?.message || "Invalid request payload.";
}

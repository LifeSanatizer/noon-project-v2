import { z } from "zod";
import {
  deploymentStatuses,
  designTypes,
  markets,
  priorities,
  requestTypes,
  workflowStatuses,
} from "@/lib/types";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const urlValueSchema = z.string().url();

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

function optionalUrlString() {
  return z
    .string()
    .trim()
    .refine((value) => value === "" || urlValueSchema.safeParse(value).success, "Use a valid URL.")
    .default("");
}

const multilineUrlString = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === "" ||
      value
        .split("\n")
        .map((part) => part.trim())
        .filter(Boolean)
        .every((part) => urlValueSchema.safeParse(part).success),
    "Every Drive link must be a valid URL.",
  )
  .default("");

export const signInSchema = z.object({
  role: z.enum(["manager", "onsite", "design"]),
  userId: optionalTrimmedString(80),
  password: z.string().min(1, "Access code is required."),
  next: z.string().trim().default(""),
});

const taskCreateShape = {
  campaignName: z.string().trim().min(1, "Campaign name is required.").max(120),
  brand: optionalTrimmedString(120),
  category: optionalTrimmedString(120),
  requestType: z.enum(requestTypes),
  market: z.enum(markets),
  commercialRequester: optionalTrimmedString(120),
  commercialReference: optionalTrimmedString(120),
  priority: z.enum(priorities),
  workflowStatus: z.enum(workflowStatuses),
  assignedOwner: optionalTrimmedString(80),
  backupOwner: optionalTrimmedString(80),
  requestedStartDate: optionalDateString(),
  requestedEndDate: optionalDateString(),
  briefSentDate: optionalDateString(),
  designOwner: optionalTrimmedString(120),
  finalAssetsLink: optionalUrlString(),
  brandAssetsLink: multilineUrlString,
  additionalDriveLink: optionalUrlString(),
  actualGoLiveDate: optionalDateString(),
  actualEndDate: optionalDateString(),
  snoozeUntil: optionalDateString(),
  notes: optionalTrimmedString(2000),
  lastUpdatedBy: optionalTrimmedString(80),
  deploymentStatus: z.enum(deploymentStatuses).default("Not started"),
  designType: z.enum(designTypes).default("No design required"),
};

export const taskCreateSchema = z.object(taskCreateShape).superRefine((input, context) => {
  if (input.requestedStartDate && input.requestedEndDate && input.requestedEndDate < input.requestedStartDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Requested end date cannot be before the requested start date.",
      path: ["requestedEndDate"],
    });
  }

  if (input.actualGoLiveDate && input.actualEndDate && input.actualEndDate < input.actualGoLiveDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Actual end date cannot be before actual go live date.",
      path: ["actualEndDate"],
    });
  }
});

export const taskUpdateSchema = z.object(taskCreateShape).partial();

const userCreateShape = {
  name: z.string().trim().min(1, "Name is required.").max(120),
  email: z.string().trim().email("Use a valid email address.").or(z.literal("")),
  role: z.enum(["manager", "onsite", "design"]),
  market: z.string().trim().min(1, "Market is required.").max(40),
  timeZone: optionalTrimmedString(120),
  phone: optionalTrimmedString(40),
  avatarUrl: optionalUrlString(),
  availabilityStatus: z.enum(["in", "out"]).default("in"),
  outUntil: optionalDateString(),
  availabilityNote: optionalTrimmedString(200),
  isActive: z.boolean().default(true),
};

export const userCreateSchema = z.object(userCreateShape);
export const userUpdateSchema = z.object(userCreateShape).partial();

export const availabilityUpdateSchema = z
  .object({
    availabilityStatus: z.enum(["in", "out"]),
    outUntil: optionalDateString(),
    availabilityNote: optionalTrimmedString(200),
  })
  .superRefine((input, context) => {
    if (input.availabilityStatus === "out" && !input.outUntil) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Out status requires an out-until date.",
        path: ["outUntil"],
      });
    }
  });

export const coverageActionSchema = z
  .object({
    reassignedOwner: optionalTrimmedString(80),
    holdDays: z.coerce.number().int().min(0).max(30),
  })
  .superRefine((input, context) => {
    if (!input.reassignedOwner && input.holdDays <= 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Choose a reassignment target or hold the task for at least one day.",
        path: ["holdDays"],
      });
    }
  });

export function getValidationErrorMessage(error: z.ZodError) {
  return error.issues[0]?.message || "Invalid request payload.";
}

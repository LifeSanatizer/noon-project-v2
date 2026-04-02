# Google Sheets Schema

The live spreadsheet uses these tabs:

- `Tasks`
- `Users`
- `Activity`

Header order should match the source-of-truth schema in:

- `src/lib/sheet-schema.ts`

## Tasks headers
- `taskId`
- `campaignName`
- `brand`
- `category`
- `requestType`
- `market`
- `commercialRequester`
- `commercialReference`
- `priority`
- `workflowStatus`
- `assignedOwner`
- `backupOwner`
- `requestDate`
- `requestedStartDate`
- `requestedEndDate`
- `designType`
- `designSlaDays`
- `briefDueDate`
- `briefStatus`
- `briefSentDate`
- `designExpectedDate`
- `designOwner`
- `designCheckStatus`
- `brandAssetsLink`
- `finalAssetsLink`
- `additionalDriveLink`
- `assetsReady`
- `deploymentStatus`
- `deploymentPlatforms`
- `actualGoLiveDate`
- `actualEndDate`
- `snoozeUntil`
- `notes`
- `lastUpdatedBy`
- `lastUpdatedOn`
- `updatedAtIso`

## Users headers
- `userId`
- `name`
- `email`
- `role`
- `market`
- `timeZone`
- `availabilityStatus`
- `outUntil`
- `availabilityNote`
- `isActive`
- `phone`
- `avatarUrl`
- `updatedAtIso`

## Activity headers
- `activityId`
- `entityType`
- `entityId`
- `entityLabel`
- `action`
- `actor`
- `source`
- `summary`
- `businessDate`
- `businessTime`
- `loggedAtIso`
- `changedFields`

## Rules
- Never rename required headers after go-live.
- Never duplicate `taskId` or `userId`.
- Treat `updatedAtIso` as app-managed concurrency metadata.
- Keep `Activity` append-only.

export const designTypes = [
  "No design required",
  "Banners",
  "P1 widgets",
  "Homepage widgets",
  "Full page + HW + banners",
] as const;

export const priorities = ["P0", "P1", "P2", "P3"] as const;

export const requestTypes = [
  "Top Carousel",
  "In Focus Today",
  "Household Favourites",
  "L2 Banners",
  "Post order horizontal scroll",
  "New - Post order horizontal scroll",
  "Open collection",
  "Our top picks",
  "Popular brands",
  "Must Try",
  "Post order vertical scroll - Large banners leading to collection",
  "Post order vertical scroll - Video (1/2) leading to collection",
  "Post order vertical scroll - Hero SKU based widget leading to collection",
  "Brand Funded Offers - Logo (40x40)",
  "Search Nudge",
  "Brand Funded Offers - Masthead",
  "Masthead",
  "L2 information banner",
  "L2 Inline Banner",
  "Brand Funded Offers - Logo (500x500)",
  "Search Inline Chiclets",
  "Search Inline Brand Logos",
  "Brand Store on SF HP",
  "ALL bau sizes",
  "Themed Carousels",
  "CAT Tile",
  "T&C creative",
  "sub-cat pills",
  "Emailer",
  "STORY",
  "All BAU sizes + Emailer + IG Story",
  "Coupon Tray",
  "Banners - Hero (706x320) & in-category (800x300)",
  "HERO WIDGET - Tile",
  "IG Story",
  "All BAU sizes + Emailer + IG Story +NC + NF",
  "All BAU sizes + Coupon Tray",
  "All BAU sizes + Emailer + IG Story +NC + NF + Section Header + Tile",
  "Side pills",
  "Lower Strip",
  "All BAU sizes + NC + NF",
  "NC and NF",
  "Pop Up 990x 360",
  "All BAU sizes + Coupon Tray + NC + NF",
  "All BAU sizes + Coupon Tray + NC + NF+ Pop Up 990x 360",
  "DM Assets",
  "NC midscroll",
  "Hero Widget Related",
  "Hero widget + Cat tile",
  "In-app story",
  "All BAU Sizes + Pop-up 990x360",
  "Campaign Page [ Entry Points + Event Banners + Event Tiles (brand/cat) + Titles/Headers +NF +NC +Ig story + Emailer ]",
  "SKU images",
  "Only NC & NF required",
  "Campaign +Masthead",
  "Mid Page hero widget",
  "HP Section",
  "Instagram Story",
  "tag",
  "Upper Strip - In cat",
  "Tiles inside Campaign Page",
  "in-app story & category tile image",
  "Big Module only",
  "mid-page Hero widget",
  "Shop by store Tile",
  "Floating tile",
  "Entry points + Masthead",
  "Landing Page Tiles",
  "NF Hero Banner",
  "NF Midscroll",
  "NF Thin Strip",
  "P1 Widget",
  "Hero Widget",
  "Themed carousel + BAU assets + Insta story",
  "TnC",
  "Lowere strip+ upper strip in cat",
  "BAU+strips",
  "Random asset, size remain same",
  "In category Recommended Brands",
  "Post order banner",
  "Hp Cat tile & In app story",
  "Tracking banner (5400x2925)",
  "Middle button icon",
  "P1 + BAU",
  "Leaflet",
  "All BAU sizes + Emailer + IG Story + Strip",
  "Campaign Page [ Entry Points + Event Banners + Event Tiles (brand/cat) + Titles/Headers +NF +NC +Ig story + Emailer ] + Hero Widget",
  "Landing Page Tiles + Hero Widget Tile",
  "Tiles under masthead",
  "Hero Banner + Strip + IG Story",
  "P1 + MH + MH tiles",
  "706x320 + HW strips + Bottomsheet",
  "Noon core pop-up",
  "Google digital marketing",
  "Spin the wheel logo",
  "Bottomsheet(new size)",
  "BAU + Tracking page banner",
  "All BAU + Ig story + tracking screen banner",
  "Thin banner",
  "Only Hero banner + Ig story",
  "BAU + Bottomsheet +Multi Tab Banner + Ig story",
  "Insta Story + Bottomsheet",
  "P1 Widget + MH + BAU | Instagram Story",
  "Popular brand tile - Multi tab",
  "Masthead + Tiles inside campaign page",
] as const;

export const workflowStatuses = [
  "Done",
  "wip",
  "not picked",
  "waiting for commercial",
  "Pending feedback",
  "paused for now",
  "waiting for stock",
  "waiting for admon team",
  "design not needed",
  "waiting for data",
  "next week",
  "Cancelled",
  "Waiting for go live date,asset made",
  "To be done later",
  "waiting for growth",
] as const;

export const markets = ["UAE", "KSA"] as const;

export const deploymentStatuses = [
  "Not started",
  "Ready to deploy",
  "Go live today",
  "Live",
  "Completed",
  "Cancelled",
  "Paused",
  "Delayed - stock",
  "Delayed - brand",
  "Delayed - other",
] as const;

export const briefStatuses = [
  "Not needed",
  "Not briefed",
  "Brief due today",
  "Briefed",
  "Design in progress",
  "Design delayed",
  "Design done",
] as const;

export const activityEntityTypes = ["task", "user"] as const;

export const activityActions = [
  "task_created",
  "task_updated",
  "task_deleted",
  "task_reassigned",
  "task_snoozed",
  "task_schedule_updated",
  "user_created",
  "user_updated",
  "user_deleted",
  "user_availability_updated",
] as const;

export type Role = "manager" | "onsite" | "design";
export type AvailabilityStatus = "in" | "out";
export type Priority = (typeof priorities)[number];
export type RequestType = (typeof requestTypes)[number];
export type WorkflowStatus = (typeof workflowStatuses)[number];
export type Market = (typeof markets)[number];
export type DesignType = (typeof designTypes)[number];
export type DeploymentStatus = (typeof deploymentStatuses)[number];
export type BriefStatus = (typeof briefStatuses)[number];
export type ActivityEntityType = (typeof activityEntityTypes)[number];
export type ActivityAction = (typeof activityActions)[number];

export type User = {
  userId: string;
  name: string;
  email: string;
  role: Role;
  market: string;
  timeZone?: string;
  availabilityStatus?: AvailabilityStatus;
  outUntil?: string;
  availabilityNote?: string;
  isActive: boolean;
  phone?: string;
  avatarUrl?: string;
  updatedAtIso: string;
};

export type Task = {
  taskId: string;
  campaignName: string;
  brand: string;
  category: string;
  requestType: RequestType;
  market: Market;
  commercialRequester: string;
  commercialReference: string;
  priority: Priority;
  workflowStatus: WorkflowStatus;
  assignedOwner: string;
  backupOwner: string;
  requestDate: string;
  requestedStartDate: string;
  requestedEndDate: string;
  designType: DesignType;
  designSlaDays: number;
  briefDueDate: string;
  briefStatus: BriefStatus;
  briefSentDate: string;
  designExpectedDate: string;
  designOwner: string;
  designCheckStatus: string;
  brandAssetsLink: string;
  finalAssetsLink: string;
  additionalDriveLink: string;
  assetsReady: boolean;
  deploymentStatus: DeploymentStatus;
  deploymentPlatforms: string;
  actualGoLiveDate: string;
  actualEndDate: string;
  snoozeUntil: string;
  notes: string;
  lastUpdatedBy: string;
  lastUpdatedOn: string;
  updatedAtIso: string;
};

export type ActivityLogFieldChange = {
  field: string;
  before: string;
  after: string;
};

export type ActivityLogEntry = {
  activityId: string;
  entityType: ActivityEntityType;
  entityId: string;
  entityLabel: string;
  action: ActivityAction;
  actor: string;
  source: string;
  summary: string;
  businessDate: string;
  businessTime: string;
  loggedAtIso: string;
  changedFields: ActivityLogFieldChange[];
};

export type ManagerDashboard = {
  counts: {
    goLiveToday: number;
    goLiveTomorrow: number;
    goLiveNext7Days: number;
    briefsDueToday: number;
    overdueBriefs: number;
    designChecksToday: number;
    delayedOrSnoozed: number;
    unassigned: number;
    outToday: number;
    impactedCoverage: number;
  };
  sections: {
    goLiveToday: Task[];
    goLiveTomorrow: Task[];
    goLiveNext7Days: Task[];
    briefsDueToday: Task[];
    overdueBriefs: Task[];
    designChecksToday: Task[];
    delayedOrSnoozed: Task[];
    unassigned: Task[];
    impactedCoverage: Task[];
  };
  outTodayUsers: User[];
};

export type OnsiteDashboard = {
  owner: User;
  myGoLiveToday: Task[];
  myBriefToday: Task[];
  upcoming: Task[];
  readyToDeploy: Task[];
  pastProjects: Task[];
};

export type DesignDashboard = {
  pendingAssets: Task[];
  checksToday: Task[];
};

/** Rename the product here. */
export const APP_NAME = "HamaSoko";
export const COMPANY_NAME = "Oduma Corp";
export const COMPANY_URL = "https://www.odumacorp.com";
export const SUPPORT_EMAIL = "support@odumacorp.com";
export const TAGLINE = "Moving out? Sell what you won't carry.";

export const CONDITIONS = ["like_new", "good", "fair", "needs_repair"] as const;
export const PRICE_TYPES = ["fixed", "offers", "free"] as const;
export const ITEM_STATUSES = ["draft", "pending", "available", "reserved", "sold", "removed"] as const;
export const DISTANCES = [1, 3, 5, 10, 25] as const;
export const REPORT_TYPES = ["no_show", "not_as_described", "payment", "stolen", "other"] as const;
export const MAX_IMAGES = 10;
export const DEFAULT_CENTER = { lat: -1.2864, lng: 36.8172 }; // Nairobi

export const CONDITION_LABELS: Record<string, string> = {
  like_new: "Like new",
  good: "Good",
  fair: "Fair",
  needs_repair: "Needs repair",
};
export const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  pending: "Waiting for approval",
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  removed: "Removed",
};
export const PICKUP_SLOTS: Record<string, string> = {
  weekday_mornings: "Weekday mornings",
  weekday_evenings: "Weekday evenings",
  weekends: "Weekends",
  any_time: "Any time",
};
export const REPORT_LABELS: Record<string, string> = {
  no_show: "Did not show up",
  not_as_described: "Item not as described",
  payment: "Payment problem",
  stolen: "Suspected stolen goods",
  other: "Something else",
};

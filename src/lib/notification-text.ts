/** Wording for each notification type. Values in braces are filled from params. */
export const NOTIFICATION_TEXT: Record<string, { title: string; body: string }> = {
  interest: { title: "Someone is interested", body: "{name} is interested in your {item}." },
  chosen: { title: "You were chosen", body: "{item} is reserved for you. You can now see the phone number and pickup spot." },
  next_in_line: { title: "You're next in line", body: "{item} is reserved for someone else. You are next in line." },
  your_turn: { title: "It is your turn", body: "{item} is now reserved for you." },
  reservation_expiring: { title: "Reservation ending soon", body: "The reservation for {item} ends in a few hours." },
  reservation_expired: { title: "Reservation ended", body: "The reservation for {item} has ended." },
  reservation_cancelled: { title: "Buyer cancelled", body: "{name} cancelled {item}. Tap to choose the next buyer." },
  released: { title: "Reservation released", body: "{item} is no longer reserved for you." },
  collected_wait: { title: "Confirm the pickup", body: "{name} tapped Collected for {item}. Tap Collected too." },
  sold: { title: "Pickup done", body: "{item} was collected. Please leave a rating." },
  review: { title: "New rating", body: "{name} rated you {n} out of 5." },
  price_drop: { title: "Price dropped", body: "{item}, which you saved, now costs {price}." },
  match: { title: "An item you are looking for", body: "{item} was posted near you for {price}." },
  nudge: { title: "A seller has something for you", body: "{name} thinks you might want {item}." },
  sale_ending: { title: "Your sale is ending soon", body: "Your last pickup day is close. Drop prices or extend the sale." },
  sale_ended: { title: "Your sale has ended", body: "Unsold items are hidden. Extend the sale, make them free, or close it." },
  message: { title: "New message", body: "{name}: {text}" },
  item_approved: { title: "Item approved", body: "{item} can now be seen by buyers." },
  item_rejected: { title: "Item not approved", body: "{item} was not approved. Reason: {reason}" },
  item_changes: { title: "Please change your item", body: "{item} needs changes: {reason}" },
  account_approved: { title: "Account approved", body: "Your account has been checked and approved." },
  report_update: { title: "Update on your report", body: "{text}" },
  announcement: { title: "{title}", body: "{text}" },
};

export function fill(text: string, params: Record<string, unknown>): string {
  return text.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ""));
}

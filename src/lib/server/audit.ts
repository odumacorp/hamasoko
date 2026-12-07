import { db } from "./db";
import type { CurrentUser } from "./auth";

export const fullName = (u: CurrentUser | null | undefined) =>
  u?.profile ? `${u.profile.firstName} ${u.profile.lastName}`.trim() : "Unknown";

export async function audit(
  admin: CurrentUser,
  action: string,
  extra: { targetType?: string; targetId?: string; onBehalfOf?: string; detail?: string } = {},
) {
  await db.auditLog.create({ data: { adminId: admin.id, adminName: fullName(admin), action, ...extra } });
}

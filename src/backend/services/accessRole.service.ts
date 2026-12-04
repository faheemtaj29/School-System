import { dbConnect } from "@/backend/config/database";
import { hashPassword } from "@/backend/lib/password";
import { AccessRole, ACCESS_MODULES, type AccessPermission } from "@/backend/models/AccessRole";
import { User } from "@/backend/models/User";
import { ServiceError, type SessionUser } from "@/backend/types";

const defaults: { key: string; name: string; permissions: AccessPermission[] }[] = [
  { key: "accounts", name: "Accounts", permissions: ["workspace.read", "accounting.read", "accounting.write", "fees.read"] },
  { key: "admissions", name: "Admissions", permissions: ["workspace.read", "admissions.read", "admissions.write", "students.read"] },
  { key: "front_desk", name: "Front Desk", permissions: ["workspace.read", "students.read", "fees.read", "fees.write", "admissions.read"] },
];

export const validPermissions = ["workspace.read", ...ACCESS_MODULES.flatMap((area) => [`${area}.read`, `${area}.write`])] as AccessPermission[];

async function seedDefaults() {
  await dbConnect();
  for (const role of defaults) {
    await AccessRole.updateOne({ key: role.key }, { $setOnInsert: { ...role, isDefault: true, isActive: true } }, { upsert: true });
  }
}

function normalizePermissions(values: string[]): AccessPermission[] {
  const allowed = new Set<string>(validPermissions);
  return [...new Set(values.filter((value) => allowed.has(value)))] as AccessPermission[];
}

/**
 * Re-resolve every session from MongoDB on each protected request.
 *
 * Previously only custom staff roles were re-checked, so a built-in admin/teacher/
 * student/parent JWT stayed valid for its full 7-day lifetime even after the account
 * was deactivated, deleted, demoted or had its owner flag revoked.
 */
export async function liveAccess(session: SessionUser): Promise<SessionUser | null> {
  await dbConnect();
  const user = await User.findById(session.id).select("name email role isActive isOwner accessRoleKey tokenVersion").lean();
  if (!user || user.isActive === false || user.role !== session.role) return null;
  // A password change/reset invalidates every token issued before it.
  if ((session.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) return null;

  // Built-in roles keep their role, but name/email/owner are refreshed from the DB.
  if (!session.accessRoleKey) {
    return { ...session, name: user.name, email: user.email, isOwner: user.isOwner === true };
  }

  // Custom staff roles must still be active and hold an active access role.
  if (user.role !== "staff" || !user.accessRoleKey) return null;
  const role = await AccessRole.findOne({ key: user.accessRoleKey, isActive: true }).lean();
  if (!role) return null;
  return { id: String(user._id), email: user.email, name: user.name, role: user.role,
    accessRoleKey: role.key, permissions: role.permissions || [] };
}

async function owner(session: SessionUser) {
  if (session.role !== "admin") throw new ServiceError("FORBIDDEN", "Owner access required", 403);
  await dbConnect();
  const current = await User.findById(session.id).select("isOwner isActive role").lean();
  if (current?.role !== "admin" || !current.isActive) throw new ServiceError("FORBIDDEN", "Owner access required", 403);
  if (current.isOwner) return;
  const existingOwner = await User.exists({ role: "admin", isOwner: true, isActive: true });
  if (existingOwner) throw new ServiceError("FORBIDDEN", "Owner access required", 403);
  const first = await User.findOne({ role: "admin", isActive: true }).sort({ createdAt: 1, _id: 1 }).select("_id").lean();
  if (!first || String(first._id) !== session.id) throw new ServiceError("FORBIDDEN", "Owner access required", 403);
  // Existing installations predate the owner flag; the earliest active admin is the setup owner.
  await User.updateOne({ _id: first._id, isOwner: { $ne: true } }, { $set: { isOwner: true } });
}

export const accessRoleService = {
  async list(session: SessionUser) {
    await owner(session);
    await seedDefaults();
    const [roles, users] = await Promise.all([
      AccessRole.find().sort({ isDefault: -1, name: 1 }).lean(),
      User.find({ role: "staff", accessRoleKey: { $exists: true, $ne: "" } })
        .select("name email accessRoleKey isActive createdAt").sort({ name: 1 }).lean(),
    ]);
    return { roles, users, permissions: validPermissions };
  },

  async saveRole(session: SessionUser, input: { key?: string; name: string; permissions: string[]; isActive?: boolean }) {
    await owner(session);
    await seedDefaults();
    const key = String(input.key || input.name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    if (!/^[a-z][a-z0-9_]{2,39}$/.test(key)) throw new ServiceError("VALIDATION", "Role needs a name of at least 3 letters", 400);
    if (!input.name.trim()) throw new ServiceError("VALIDATION", "Role name is required", 400);
    const permissions = normalizePermissions(input.permissions);
    if (permissions.length !== new Set(input.permissions).size) throw new ServiceError("VALIDATION", "Unknown permission", 400);
    const role = await AccessRole.findOneAndUpdate({ key }, {
      $set: { name: input.name.trim(), permissions, isActive: input.isActive !== false },
      $setOnInsert: { key, isDefault: defaults.some((item) => item.key === key) },
    }, { upsert: true, new: true, runValidators: true });
    return { role };
  },

  async createUser(session: SessionUser, input: { name: string; email: string; password: string; accessRoleKey: string }) {
    await owner(session);
    await seedDefaults();
    const role = await AccessRole.findOne({ key: input.accessRoleKey, isActive: true }).lean();
    if (!role) throw new ServiceError("VALIDATION", "Select an active role", 400);
    const user = await User.create({ name: input.name.trim(), email: input.email.trim().toLowerCase(),
      password: await hashPassword(input.password), role: "staff", accessRoleKey: role.key, isActive: true });
    return { user: { id: String(user._id), name: user.name, email: user.email, accessRoleKey: role.key, isActive: true } };
  },

  async assignUser(session: SessionUser, input: { userId: string; accessRoleKey: string; isActive: boolean }) {
    await owner(session);
    await seedDefaults();
    const role = await AccessRole.findOne({ key: input.accessRoleKey, isActive: true }).lean();
    if (!role) throw new ServiceError("VALIDATION", "Select an active role", 400);
    const user = await User.findOneAndUpdate({ _id: input.userId, role: "staff" },
      { $set: { accessRoleKey: role.key, isActive: input.isActive } }, { new: true });
    if (!user) throw new ServiceError("NOT_FOUND", "Staff login not found", 404);
    return { user: { id: String(user._id), name: user.name, email: user.email, accessRoleKey: role.key, isActive: user.isActive } };
  },
};

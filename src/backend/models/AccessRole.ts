import { Schema, model, models } from "mongoose";

export const ACCESS_MODULES = ["accounting", "admissions", "fees", "students"] as const;
export type AccessModule = typeof ACCESS_MODULES[number];
export type AccessPermission = `${AccessModule}.${"read" | "write"}` | "workspace.read";

export interface IAccessRole {
  key: string;
  name: string;
  permissions: AccessPermission[];
  isDefault: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IAccessRole>({
  key: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  permissions: [{ type: String, enum: ["workspace.read", ...ACCESS_MODULES.flatMap((area) => [`${area}.read`, `${area}.write`])] }],
  isDefault: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export const AccessRole = models.AccessRole || model<IAccessRole>("AccessRole", schema);

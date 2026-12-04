import { Schema, models, model } from "mongoose";

export type UserRole = "admin" | "teacher" | "student" | "parent" | "staff";

export interface IUser {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  accessRoleKey?: string;
  isOwner?: boolean;
  phone?: string;
  isActive: boolean;
  /** Incremented whenever credentials change; invalidates every older session. */
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ["admin", "teacher", "student", "parent", "staff"],
      default: "admin",
    },
    accessRoleKey: { type: String, trim: true, lowercase: true },
    isOwner: { type: Boolean, default: false },
    phone: String,
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const User = models.User || model<IUser>("User", UserSchema);

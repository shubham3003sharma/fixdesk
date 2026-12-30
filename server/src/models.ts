import mongoose, { Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

export const STATUSES = ["new", "in_progress", "ready", "collected"] as const;
export type Status = (typeof STATUSES)[number];

export const ROLES = ["owner", "technician"] as const;
export type Role = (typeof ROLES)[number];

const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ROLES, required: true },
});

const jobSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    customer: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      email: { type: String, default: "" },
    },
    device: { type: String, required: true },
    problem: { type: String, required: true },
    status: { type: String, enum: STATUSES, default: "new", required: true },
    price: { type: Number, default: null, min: 0 },
    receivedAt: { type: Date, required: true, index: true },
    dueAt: { type: Date, required: true },
    readyAt: { type: Date, default: null },
    collectedAt: { type: Date, default: null },
    notes: [{ text: { type: String, required: true }, by: String, at: Date }],
    history: [{ status: { type: String, enum: STATUSES }, by: String, at: Date }],
  },
  { versionKey: false },
);
jobSchema.index({ status: 1, dueAt: 1 });

export const User = mongoose.model("User", userSchema);
export const Job = mongoose.model("Job", jobSchema);
export type JobDoc = HydratedDocument<InferSchemaType<typeof jobSchema>>;

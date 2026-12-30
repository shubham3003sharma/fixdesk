import mongoose from "mongoose";
import { expect, it } from "vitest";
import { Job, User } from "../src/models.ts";
import { resetIfDue } from "../src/seed.ts";
import { PASSWORD, useDatabase } from "./helpers.ts";

useDatabase();

async function ageDemoData(hours: number) {
  const users = await User.find().lean();
  await User.deleteMany({});
  const created = Math.floor(Date.now() / 1000) - hours * 3600;
  await User.insertMany(users.map((u) => ({ ...u, _id: mongoose.Types.ObjectId.createFromTime(created + Math.random() * 60) })));
}

it("loads sample data into an empty database", async () => {
  await Promise.all([User.deleteMany({}), Job.deleteMany({})]);
  expect(await resetIfDue(PASSWORD, 0)).toBe(true);
  expect(await Job.countDocuments()).toBe(28);
});

it("replaces old demo data but keeps recent data", async () => {
  await Job.deleteMany({});
  expect(await resetIfDue(PASSWORD, 6)).toBe(false);
  await ageDemoData(7);
  expect(await resetIfDue(PASSWORD, 6)).toBe(true);
  expect(await Job.countDocuments()).toBe(28);
});

it("never replaces data when resets are off", async () => {
  await ageDemoData(1000);
  expect(await resetIfDue(PASSWORD, 0)).toBe(false);
});

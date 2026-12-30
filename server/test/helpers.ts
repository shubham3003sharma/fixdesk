import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, inject } from "vitest";
import { createApp, type AppOptions } from "../src/app.ts";
import { Job, User, type Role } from "../src/models.ts";
import { resetDemo } from "../src/seed.ts";

export const PASSWORD = "test-password";

export function makeApp(options: Partial<AppOptions> = {}) {
  return createApp({
    jwtSecret: "test-secret",
    limits: { requestsPerHour: 1000, loginsPer15Min: 1000 },
    ...options,
  });
}

export function useDatabase() {
  beforeAll(async () => {
    await mongoose.connect(inject("mongoUri"), { dbName: `test-${randomUUID()}` });
    await Promise.all([User.init(), Job.init()]);
  });
  beforeEach(() => resetDemo(PASSWORD));
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

export async function signedIn(role: Role, app = makeApp()) {
  const agent = request.agent(app);
  await agent.post("/api/demo-login").send({ role }).expect(200);
  return agent;
}

import request from "supertest";
import { describe, expect, it } from "vitest";
import { Job } from "../src/models.ts";
import { makeApp, useDatabase } from "./helpers.ts";

useDatabase();
const app = makeApp();
const valid = { name: "Sam Lee", phone: "555-0199", email: "", device: "iPhone 14", problem: "Cracked screen" };

describe("repair requests", () => {
  it("creates a new job and returns a tracking code", async () => {
    const res = await request(app).post("/api/requests").send(valid).expect(201);
    expect(res.body.code).toMatch(/^FD-[2-9A-HJ-NP-Z]{8}$/);
    const job = await Job.findOne({ code: res.body.code }).lean();
    expect(job).toMatchObject({ status: "new", price: null, customer: { name: "Sam Lee" } });
  });

  it("names the fields that are wrong", async () => {
    const res = await request(app).post("/api/requests").send({ ...valid, name: " ", email: "nope" }).expect(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(["email", "name"]);
  });

  it("ignores status and price sent by the customer", async () => {
    const res = await request(app).post("/api/requests").send({ ...valid, status: "collected", price: 1 }).expect(201);
    expect(await Job.findOne({ code: res.body.code }).lean()).toMatchObject({ status: "new", price: null });
  });

  it("limits how many requests one visitor can send", async () => {
    const limited = makeApp({ limits: { requestsPerHour: 1, loginsPer15Min: 1 } });
    await request(limited).post("/api/requests").send(valid).expect(201);
    await request(limited).post("/api/requests").send(valid).expect(429);
  });
});

describe("tracking", () => {
  it("shows progress without private details", async () => {
    const job = (await Job.findOne({ status: "ready" }).lean())!;
    const res = await request(app).get(`/api/track/${job.code.toLowerCase()}`).expect(200);
    expect(res.body.status).toBe("ready");
    expect(Object.keys(res.body).sort()).toEqual(["code", "device", "dueAt", "history", "status"]);
    expect(Object.keys(res.body.history[0]).sort()).toEqual(["at", "status"]);
  });

  it("returns 404 for an unknown code", async () => {
    await request(app).get("/api/track/FD-NOPE").expect(404);
  });
});

import request from "supertest";
import { describe, expect, it } from "vitest";
import { Job } from "../src/models.ts";
import { makeApp, PASSWORD, signedIn, useDatabase } from "./helpers.ts";

useDatabase();
const app = makeApp();

describe("signing in", () => {
  it("accepts the right password and rejects a wrong one", async () => {
    const email = "owner@fixdesk.example";
    const ok = await request(app).post("/api/login").send({ email, password: PASSWORD }).expect(200);
    expect(ok.body).toEqual({ name: "Olivia Hart", role: "owner" });
    expect(ok.headers["set-cookie"]![0]).toMatch(/HttpOnly/);
    await request(app).post("/api/login").send({ email, password: "wrong" }).expect(401);
  });

  it("rejects objects in place of text", async () => {
    await request(app).post("/api/login").send({ email: { $ne: null }, password: { $ne: null } }).expect(400);
  });

  it("ends the session on sign out", async () => {
    const agent = await signedIn("owner");
    await agent.get("/api/me").expect(200);
    await agent.post("/api/logout").expect(204);
    await agent.get("/api/me").expect(401);
  });
});

describe("access rules", () => {
  it("keeps every staff route behind sign in", async () => {
    const id = String((await Job.findOne().lean())!._id);
    const calls = [
      request(app).get("/api/me"),
      request(app).get("/api/dashboard"),
      request(app).get("/api/jobs"),
      request(app).get(`/api/jobs/${id}`),
      request(app).patch(`/api/jobs/${id}/status`).send({ from: "new", to: "in_progress" }),
      request(app).post(`/api/jobs/${id}/notes`).send({ text: "hi" }),
      request(app).patch(`/api/jobs/${id}/price`).send({ price: 5 }),
    ];
    for (const res of await Promise.all(calls)) expect(res.status).toBe(401);
  });

  it("rejects a forged session", async () => {
    await request(app).get("/api/me").set("Cookie", "fixdesk_session=eyJhbGciOiJub25lIn0.eyJyb2xlIjoib3duZXIifQ.").expect(401);
  });

  it("shows revenue to the owner only", async () => {
    const [owner, technician] = await Promise.all([signedIn("owner"), signedIn("technician")]);
    expect((await owner.get("/api/dashboard").expect(200)).body.revenue30Days).toBeGreaterThan(0);
    expect((await technician.get("/api/dashboard").expect(200)).body).not.toHaveProperty("revenue30Days");
  });

  it("lets only the owner set a price", async () => {
    const id = String((await Job.findOne({ status: "new" }).lean())!._id);
    const [owner, technician] = await Promise.all([signedIn("owner"), signedIn("technician")]);
    await technician.patch(`/api/jobs/${id}/price`).send({ price: 50 }).expect(403);
    await owner.patch(`/api/jobs/${id}/price`).send({ price: -1 }).expect(400);
    expect((await owner.patch(`/api/jobs/${id}/price`).send({ price: 49.99 }).expect(200)).body.price).toBe(49.99);
  });
});

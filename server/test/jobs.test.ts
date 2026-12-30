import { describe, expect, it } from "vitest";
import { Job } from "../src/models.ts";
import { signedIn, useDatabase } from "./helpers.ts";

useDatabase();
const newJobId = async () => String((await Job.findOne({ status: "new" }).lean())!._id);

describe("moving a job", () => {
  it("goes through every step and records who moved it", async () => {
    const agent = await signedIn("technician");
    const url = `/api/jobs/${await newJobId()}/status`;
    await agent.patch(url).send({ from: "new", to: "in_progress" }).expect(200);
    const ready = await agent.patch(url).send({ from: "in_progress", to: "ready" }).expect(200);
    expect(ready.body.readyAt).toBeTruthy();
    const done = await agent.patch(url).send({ from: "ready", to: "collected" }).expect(200);
    expect(done.body.collectedAt).toBeTruthy();
    expect(done.body.history.map((h: { status: string }) => h.status)).toEqual(["new", "in_progress", "ready", "collected"]);
    expect(done.body.history[3].by).toBe("Theo Marsh");
  });

  it("clears the finished date when a job is moved back", async () => {
    const agent = await signedIn("technician");
    const job = (await Job.findOne({ status: "ready" }).lean())!;
    const res = await agent.patch(`/api/jobs/${job._id}/status`).send({ from: "ready", to: "in_progress" }).expect(200);
    expect(res.body.readyAt).toBeNull();
  });

  it("does not allow skipping a step", async () => {
    const agent = await signedIn("technician");
    await agent.patch(`/api/jobs/${await newJobId()}/status`).send({ from: "new", to: "ready" }).expect(400);
  });

  it("reports a conflict when two people move the same job", async () => {
    const [a, b] = await Promise.all([signedIn("owner"), signedIn("technician")]);
    const url = `/api/jobs/${await newJobId()}/status`;
    const move = { from: "new", to: "in_progress" };
    const results = await Promise.all([a.patch(url).send(move), b.patch(url).send(move)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe("finding jobs", () => {
  it("filters by status, search text and overdue", async () => {
    const agent = await signedIn("technician");
    const ready = await agent.get("/api/jobs?status=ready").expect(200);
    expect(ready.body.total).toBe(4);
    const search = await agent.get("/api/jobs?q=macbook").expect(200);
    expect(search.body.total).toBeGreaterThan(0);
    expect(search.body.jobs.every((j: { device: string }) => /macbook/i.test(j.device))).toBe(true);
    expect((await agent.get("/api/jobs?overdue=1").expect(200)).body.total).toBe(3);
    expect((await agent.get("/api/jobs?overdue=1&status=new").expect(200)).body.total).toBe(1);
  });

  it("treats special characters in a search as plain text", async () => {
    const agent = await signedIn("technician");
    expect((await agent.get("/api/jobs").query({ q: ".*" }).expect(200)).body.total).toBe(0);
  });

  it("returns different jobs on each page", async () => {
    const agent = await signedIn("technician");
    const [one, two] = await Promise.all([agent.get("/api/jobs?page=1"), agent.get("/api/jobs?page=2")]);
    const ids = [...one.body.jobs, ...two.body.jobs].map((j: { _id: string }) => j._id);
    expect(new Set(ids).size).toBe(20);
    expect(one.body).toMatchObject({ total: 28, pages: 3 });
  });

  it("returns 404 for ids that do not exist", async () => {
    const agent = await signedIn("technician");
    await agent.get("/api/jobs/not-an-id").expect(404);
    await agent.get("/api/jobs/000000000000000000000000").expect(404);
  });
});

describe("notes and dashboard", () => {
  it("adds a note with the author's name", async () => {
    const agent = await signedIn("technician");
    const res = await agent.post(`/api/jobs/${await newJobId()}/notes`).send({ text: "Part ordered" }).expect(201);
    expect(res.body.notes.at(-1)).toMatchObject({ text: "Part ordered", by: "Theo Marsh" });
  });

  it("counts match the job list", async () => {
    const agent = await signedIn("owner");
    const { body } = await agent.get("/api/dashboard").expect(200);
    expect(body).toMatchObject({ open: 16, overdue: 3, byStatus: { new: 6, in_progress: 6, ready: 4, collected: 12 } });
    expect(body.receivedPerDay).toHaveLength(14);
  });
});

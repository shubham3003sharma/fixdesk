import bcrypt from "bcryptjs";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import mongoose from "mongoose";
import path from "node:path";
import { z } from "zod";
import { endSession, requireOwner, requireStaff, startSession, type Session } from "./auth.ts";
import { canMove, createRequest, dashboard, moveJob, overdueFilter } from "./jobs.ts";
import { Job, ROLES, STATUSES, User } from "./models.ts";

export interface AppOptions {
  jwtSecret: string;
  secureCookies?: boolean;
  trustProxy?: number;
  clientDir?: string;
  limits?: { requestsPerHour: number; loginsPer15Min: number };
}

const text = (max: number) => z.string().trim().min(1, "Required").max(max);
const requestBody = z.object({
  name: text(80),
  phone: text(30),
  email: z.union([z.literal(""), z.email("Enter a valid email").max(120)]).default(""),
  device: text(80),
  problem: text(1000),
});
const loginBody = z.object({ email: z.string().max(120), password: z.string().max(200) });
const listQuery = z.object({
  status: z.enum(STATUSES).optional(),
  overdue: z.literal("1").optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
const moveBody = z.object({ from: z.enum(STATUSES), to: z.enum(STATUSES) });
const noteBody = z.object({ text: text(1000) });
const priceBody = z.object({ price: z.number().min(0).max(100_000).multipleOf(0.01).nullable() });

const PAGE_SIZE = 10;
const notFound = (res: Response) => res.status(404).json({ error: "Job not found." });

export function createApp(options: AppOptions) {
  const { jwtSecret, secureCookies = false, limits = { requestsPerHour: 20, loginsPer15Min: 30 } } = options;
  const app = express();
  if (options.trustProxy) app.set("trust proxy", options.trustProxy);
  app.use(helmet());
  app.use(express.json({ limit: "20kb" }));

  const api = express.Router();
  const staff = requireStaff(jwtSecret);
  const limiter = (windowMs: number, limit: number) =>
    rateLimit({
      windowMs,
      limit,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many attempts. Please try again later." },
    });
  const loginLimit = limiter(15 * 60_000, limits.loginsPer15Min);

  api.get("/health", (_req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ ok });
  });

  // Public
  api.post("/requests", limiter(60 * 60_000, limits.requestsPerHour), async (req, res) => {
    const job = await createRequest(requestBody.parse(req.body));
    res.status(201).json({ code: job.code });
  });

  api.get("/track/:code", async (req, res) => {
    const job = await Job.findOne({ code: String(req.params.code).trim().toUpperCase() }).lean();
    if (!job) {
      res.status(404).json({ error: "We couldn't find a repair with that code." });
      return;
    }
    res.json({
      code: job.code,
      device: job.device,
      status: job.status,
      dueAt: job.dueAt,
      history: job.history.map(({ status, at }) => ({ status, at })),
    });
  });

  // Sessions
  const signIn = (res: Response, user: Session) => {
    startSession(res, user, jwtSecret, secureCookies);
    res.json({ name: user.name, role: user.role });
  };

  api.post("/login", loginLimit, async (req, res) => {
    const { email, password } = loginBody.parse(req.body);
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: "Wrong email or password." });
      return;
    }
    signIn(res, user);
  });

  api.post("/demo-login", loginLimit, async (req, res) => {
    const { role } = z.object({ role: z.enum(ROLES) }).parse(req.body);
    const user = await User.findOne({ role });
    if (!user) {
      res.status(503).json({ error: "The demo is resetting. Try again in a moment." });
      return;
    }
    signIn(res, user);
  });

  api.post("/logout", (_req, res) => {
    endSession(res);
    res.status(204).end();
  });

  // Staff
  api.get("/me", staff, (_req, res) => {
    res.json(res.locals.session);
  });

  api.get("/dashboard", staff, async (_req, res) => {
    res.json(await dashboard((res.locals.session as Session).role === "owner"));
  });

  api.get("/jobs", staff, async (req, res) => {
    const { status, overdue, q, page } = listQuery.parse(req.query);
    const conditions: Record<string, unknown>[] = [];
    if (status) conditions.push({ status });
    if (overdue) conditions.push(overdueFilter());
    if (q) {
      const match = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
      conditions.push({ $or: [{ code: match }, { "customer.name": match }, { device: match }] });
    }
    const filter = conditions.length ? { $and: conditions } : {};
    const [jobs, total] = await Promise.all([
      Job.find(filter)
        .sort({ receivedAt: -1, _id: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .select("code customer.name device status price receivedAt dueAt")
        .lean(),
      Job.countDocuments(filter),
    ]);
    res.json({ jobs, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
  });

  api.param("id", (_req, res, next, id) => {
    if (mongoose.isValidObjectId(id)) next();
    else notFound(res);
  });

  api.get("/jobs/:id", staff, async (req, res) => {
    const job = await Job.findById(req.params.id).lean();
    if (job) res.json(job);
    else notFound(res);
  });

  api.patch("/jobs/:id/status", staff, async (req, res) => {
    const { from, to } = moveBody.parse(req.body);
    if (!canMove(from, to)) {
      res.status(400).json({ error: "Jobs can only move one step at a time." });
      return;
    }
    const id = String(req.params.id);
    const job = await moveJob(id, from, to, (res.locals.session as Session).name);
    if (job) res.json(job);
    else if (await Job.exists({ _id: id })) {
      res.status(409).json({ error: "Someone else just updated this job. Reload to see the latest." });
    } else notFound(res);
  });

  api.post("/jobs/:id/notes", staff, async (req, res) => {
    const note = { text: noteBody.parse(req.body).text, by: (res.locals.session as Session).name, at: new Date() };
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { $push: { notes: note } },
      { returnDocument: "after" },
    ).lean();
    if (job) res.status(201).json(job);
    else notFound(res);
  });

  api.patch("/jobs/:id/price", staff, requireOwner, async (req, res) => {
    const { price } = priceBody.parse(req.body);
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { $set: { price } },
      { returnDocument: "after" },
    ).lean();
    if (job) res.json(job);
    else notFound(res);
  });

  api.use((_req, res) => {
    res.status(404).json({ error: "Not found." });
  });
  app.use("/api", api);

  if (options.clientDir) {
    const dir = path.resolve(options.clientDir);
    app.use(express.static(dir));
    app.get("/{*path}", (_req, res) => res.sendFile(path.join(dir, "index.html")));
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof z.ZodError) {
      const fields = Object.fromEntries(err.issues.map((i) => [i.path.join("."), i.message]));
      res.status(400).json({ error: "Please check the highlighted fields.", fields });
      return;
    }
    const status = (err as { status?: number }).status;
    if (status && status >= 400 && status < 500) {
      res.status(status).json({ error: "Bad request." });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong." });
  });

  return app;
}

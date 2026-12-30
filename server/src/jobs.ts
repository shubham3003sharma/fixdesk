import { randomInt } from "node:crypto";
import { Job, STATUSES, type Status } from "./models.ts";

const DAY = 24 * 60 * 60 * 1000;
// Leaves out characters that are easy to misread, such as 0/O and 1/I.
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function newCode(): string {
  let code = "FD-";
  for (let i = 0; i < 8; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** Jobs move one step forward, or one step back to correct a mistake. */
export function canMove(from: Status, to: Status): boolean {
  return Math.abs(STATUSES.indexOf(from) - STATUSES.indexOf(to)) === 1;
}

export function overdueFilter(now = new Date()) {
  return { status: { $in: ["new", "in_progress"] as Status[] }, dueAt: { $lt: now } };
}

export interface RequestInput {
  name: string;
  phone: string;
  email: string;
  device: string;
  problem: string;
}

export async function createRequest(input: RequestInput) {
  const now = new Date();
  for (let attempt = 0; ; attempt++) {
    try {
      return await Job.create({
        code: newCode(),
        customer: { name: input.name, phone: input.phone, email: input.email },
        device: input.device,
        problem: input.problem,
        receivedAt: now,
        dueAt: new Date(now.getTime() + 3 * DAY),
        history: [{ status: "new", by: "Customer", at: now }],
      });
    } catch (err) {
      const duplicate = (err as { code?: number }).code === 11000;
      if (!duplicate || attempt >= 4) throw err;
    }
  }
}

/** Returns null if the job was no longer in the `from` status. */
export async function moveJob(id: string, from: Status, to: Status, by: string) {
  const at = new Date();
  const set: Record<string, unknown> = { status: to };
  if (to === "ready") Object.assign(set, from === "collected" ? { collectedAt: null } : { readyAt: at });
  if (to === "collected") set.collectedAt = at;
  if (to === "in_progress") set.readyAt = null;
  return Job.findOneAndUpdate(
    { _id: id, status: from },
    { $set: set, $push: { history: { status: to, by, at } } },
    { returnDocument: "after" },
  ).lean();
}

export async function dashboard(includeRevenue: boolean) {
  const now = new Date();
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);
  const chartStart = new Date(today.getTime() - 13 * DAY);

  const [open, overdue, finishedThisWeek, byStatus, perDay, revenue] = await Promise.all([
    Job.countDocuments({ status: { $ne: "collected" } }),
    Job.countDocuments(overdueFilter(now)),
    Job.countDocuments({ readyAt: { $gte: new Date(now.getTime() - 7 * DAY) } }),
    Job.aggregate<{ _id: Status; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Job.aggregate<{ _id: string; count: number }>([
      { $match: { receivedAt: { $gte: chartStart } } },
      { $group: { _id: { $dateToString: { date: "$receivedAt", format: "%Y-%m-%d" } }, count: { $sum: 1 } } },
    ]),
    includeRevenue
      ? Job.aggregate<{ total: number }>([
          { $match: { collectedAt: { $gte: new Date(now.getTime() - 30 * DAY) } } },
          { $group: { _id: null, total: { $sum: "$price" } } },
        ])
      : null,
  ]);

  const dayCounts = new Map(perDay.map((d) => [d._id, d.count]));
  return {
    open,
    overdue,
    finishedThisWeek,
    byStatus: Object.fromEntries(
      STATUSES.map((s) => [s, byStatus.find((b) => b._id === s)?.count ?? 0]),
    ),
    receivedPerDay: Array.from({ length: 14 }, (_, i) => {
      const date = new Date(chartStart.getTime() + i * DAY).toISOString().slice(0, 10);
      return { date, count: dayCounts.get(date) ?? 0 };
    }),
    ...(revenue && { revenue30Days: revenue[0]?.total ?? 0 }),
  };
}

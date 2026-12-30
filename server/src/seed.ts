import bcrypt from "bcryptjs";
import { newCode } from "./jobs.ts";
import { Job, STATUSES, User, type Status } from "./models.ts";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const DEMO_USERS = [
  { name: "Olivia Hart", email: "owner@fixdesk.example", role: "owner" },
  { name: "Theo Marsh", email: "technician@fixdesk.example", role: "technician" },
] as const;

// Made-up people. The phone numbers use the 555-01xx range reserved for fiction.
const CUSTOMERS = [
  "Amelia Stone", "Ben Carter", "Chloe Nguyen", "Daniel Reyes", "Ella Brooks", "Farid Khan",
  "Grace Lin", "Henry Walsh", "Isla Morgan", "Jonas Weber", "Kira Patel", "Liam Foster",
];
const REPAIRS: [device: string, problem: string, price: number][] = [
  ["iPhone 14", "Cracked screen after a fall. Touch still works in places.", 189],
  ["Dell XPS 13", "Battery drains in under an hour.", 129],
  ["Samsung Galaxy S23", "Charging port is loose and only charges at an angle.", 79],
  ["MacBook Air M2", "Coffee spilled on the keyboard. Several keys stick.", 249],
  ["Google Pixel 8", "Rear camera is blurry and will not focus.", 99],
  ["Lenovo ThinkPad T14", "Very slow to start. Wants a bigger SSD.", 145],
  ["iPad 10th gen", "Will not turn on after an update.", 89],
  ["HP Pavilion 15", "Hinge is broken and the lid will not close.", 115],
];

// [status, days since received, days from now until due]
const JOBS: [Status, number, number][] = [
  ["new", 0, 3], ["new", 0, 3], ["new", 1, 2], ["new", 1, 2], ["new", 2, 1], ["new", 4, -1],
  ["in_progress", 2, 1], ["in_progress", 2, 1], ["in_progress", 3, 1], ["in_progress", 4, -1],
  ["in_progress", 6, -3], ["in_progress", 1, 2],
  ["ready", 3, 0], ["ready", 4, -1], ["ready", 5, -2], ["ready", 7, -4],
  ["collected", 5, -2], ["collected", 6, -3], ["collected", 7, -4], ["collected", 8, -5],
  ["collected", 9, -6], ["collected", 9, -6], ["collected", 10, -7], ["collected", 11, -8],
  ["collected", 12, -9], ["collected", 13, -10], ["collected", 16, -13], ["collected", 20, -17],
];

function buildJobs(now: number) {
  return JOBS.map(([status, age, due], i) => {
    const [device, problem, price] = REPAIRS[i % REPAIRS.length]!;
    const name = CUSTOMERS[(i * 5) % CUSTOMERS.length]!;
    const received = now - age * DAY - ((i % 5) + 1) * HOUR;
    const step = Math.max(HOUR / 2, (now - received) / 5);
    const reached = STATUSES.indexOf(status);
    const at = (s: Status) => new Date(received + STATUSES.indexOf(s) * step);
    return {
      code: newCode(),
      customer: {
        name,
        phone: `555-01${String(10 + i)}`,
        email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
      },
      device,
      problem,
      status,
      price: reached >= 1 ? price : null,
      receivedAt: new Date(received),
      dueAt: new Date(now + due * DAY),
      readyAt: reached >= 2 ? at("ready") : null,
      collectedAt: reached >= 3 ? at("collected") : null,
      notes: reached >= 1
        ? [{ text: "Checked the device and confirmed the fault with the customer.", by: "Theo Marsh", at: at("in_progress") }]
        : [],
      history: STATUSES.slice(0, reached + 1).map((s) => ({
        status: s,
        by: s === "new" ? "Customer" : "Theo Marsh",
        at: at(s),
      })),
    };
  });
}

/** Deletes everything in the FixDesk collections and loads fresh demo data. */
export async function resetDemo(password: string) {
  const passwordHash = await bcrypt.hash(password, 10);
  await Promise.all([User.deleteMany({}), Job.deleteMany({})]);
  await User.insertMany(DEMO_USERS.map((u) => ({ ...u, passwordHash })));
  await Job.insertMany(buildJobs(Date.now()));
}

/**
 * Loads the demo data if there is none, or if it is older than `hours` (0 means never replace it).
 * The age comes from the database, so it still works on hosts that put the app to sleep.
 */
export async function resetIfDue(password: string, hours: number): Promise<boolean> {
  const user = await User.findOne().sort({ _id: 1 });
  const age = user ? Date.now() - user._id.getTimestamp().getTime() : Infinity;
  if (user && (hours <= 0 || age < hours * HOUR)) return false;
  await resetDemo(password);
  return true;
}

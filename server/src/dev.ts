// Local development: starts a temporary in-memory MongoDB, so data resets on every restart.
import { randomBytes } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri("fixdesk");
process.env.JWT_SECRET ??= randomBytes(32).toString("hex");
process.env.DEMO_PASSWORD ??= "fixdesk-demo";
await import("./index.ts");

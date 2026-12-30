import mongoose from "mongoose";
import { createApp } from "./app.ts";
import { resetIfDue } from "./seed.ts";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set the ${name} environment variable.`);
  return value;
}

const mongoUri = required("MONGODB_URI");
const jwtSecret = required("JWT_SECRET");
const demoPassword = required("DEMO_PASSWORD");
const resetHours = Number(process.env.DEMO_RESET_HOURS ?? 0);
const port = Number(process.env.PORT ?? 4000);

await mongoose.connect(mongoUri);
await resetIfDue(demoPassword, resetHours);
if (resetHours > 0) {
  setInterval(() => resetIfDue(demoPassword, resetHours).catch(console.error), 10 * 60 * 1000);
}

createApp({
  jwtSecret,
  secureCookies: process.env.NODE_ENV === "production",
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
  clientDir: process.env.CLIENT_DIR,
}).listen(port, () => console.log(`FixDesk is running on port ${port}`));

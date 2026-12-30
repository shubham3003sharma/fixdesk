import { MongoMemoryServer } from "mongodb-memory-server";
import type { TestProject } from "vitest/node";

// One MongoDB for the whole run. Each test file uses its own database in it.
export default async function setup(project: TestProject) {
  const mongo = await MongoMemoryServer.create();
  project.provide("mongoUri", mongo.getUri());
  return async () => {
    await mongo.stop();
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    mongoUri: string;
  }
}

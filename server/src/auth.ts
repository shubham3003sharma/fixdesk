import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ROLES, type Role } from "./models.ts";

const COOKIE = "fixdesk_session";
const MAX_AGE_SECONDS = 8 * 60 * 60;

export interface Session {
  name: string;
  role: Role;
}

export function startSession(res: Response, session: Session, secret: string, secure: boolean) {
  const token = jwt.sign({ name: session.name, role: session.role }, secret, {
    algorithm: "HS256",
    expiresIn: MAX_AGE_SECONDS,
  });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge: MAX_AGE_SECONDS * 1000,
  });
}

export function endSession(res: Response) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: "lax" });
}

function readCookie(req: Request): string | undefined {
  const pair = (req.headers.cookie ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  return pair?.slice(COOKIE.length + 1);
}

export function requireStaff(secret: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const payload = jwt.verify(readCookie(req) ?? "", secret, { algorithms: ["HS256"] });
      if (typeof payload === "string" || !ROLES.includes(payload.role)) throw new Error("bad token");
      res.locals.session = { name: payload.name, role: payload.role } satisfies Session;
    } catch {
      res.status(401).json({ error: "Please sign in." });
      return;
    }
    next();
  };
}

export function requireOwner(_req: Request, res: Response, next: NextFunction) {
  if ((res.locals.session as Session).role !== "owner") {
    res.status(403).json({ error: "Only the owner can do that." });
    return;
  }
  next();
}

import { useCallback, useEffect, useState } from "react";

export type Status = "new" | "in_progress" | "ready" | "collected";
export type Role = "owner" | "technician";

export interface Session {
  name: string;
  role: Role;
}
export interface JobSummary {
  _id: string;
  code: string;
  customer: { name: string };
  device: string;
  status: Status;
  price: number | null;
  receivedAt: string;
  dueAt: string;
}
export interface Job extends JobSummary {
  customer: { name: string; phone: string; email: string };
  problem: string;
  notes: { _id: string; text: string; by: string; at: string }[];
  history: { _id: string; status: Status; by: string; at: string }[];
}
export interface JobPage {
  jobs: JobSummary[];
  total: number;
  page: number;
  pages: number;
}
export interface Tracking {
  code: string;
  device: string;
  status: Status;
  dueAt: string;
  history: { status: Status; at: string }[];
}
export interface Dashboard {
  open: number;
  overdue: number;
  finishedThisWeek: number;
  byStatus: Record<Status, number>;
  receivedPerDay: { date: string; count: number }[];
  revenue30Days?: number;
}

export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function api<T>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
  const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Something went wrong. Please try again.", data?.fields);
  return data as T;
}

/** Loads data for a page and reloads it when the path changes. */
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<ApiError>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<T>(path, "GET", undefined, controller.signal)
      .then((result) => {
        setData(result);
        setError(undefined);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err);
      });
    return () => controller.abort();
  }, [path, version]);

  return { data, error, setData, reload: useCallback(() => setVersion((v) => v + 1), []) };
}

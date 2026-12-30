import type { ReactNode } from "react";
import type { JobSummary, Status } from "./api.ts";

export const STATUS_ORDER: Status[] = ["new", "in_progress", "ready", "collected"];
export const STATUS_LABEL: Record<Status, string> = {
  new: "New",
  in_progress: "In progress",
  ready: "Ready",
  collected: "Collected",
};

export const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const money = (amount: number) =>
  amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

export const isOverdue = (job: Pick<JobSummary, "status" | "dueAt">) =>
  (job.status === "new" || job.status === "in_progress") && new Date(job.dueAt) < new Date();

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${status}`}>{STATUS_LABEL[status]}</span>;
}

export function Steps({ status }: { status: Status }) {
  const current = STATUS_ORDER.indexOf(status);
  return (
    <ol className="steps">
      {STATUS_ORDER.map((s, i) => (
        <li key={s} className={i <= current ? "done" : ""} aria-current={i === current ? "step" : undefined}>
          {STATUS_LABEL[s]}
        </li>
      ))}
    </ol>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <em>{error}</em>}
    </label>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p className="error" role="alert">{children}</p>;
}

export function Loading() {
  return <p className="muted" role="status">Loading…</p>;
}

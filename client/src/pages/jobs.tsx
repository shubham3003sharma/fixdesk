import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { useLoad, type JobPage } from "../api.ts";
import { date, ErrorNote, isOverdue, Loading, money, STATUS_LABEL, STATUS_ORDER, StatusBadge } from "../ui.tsx";

export function JobsPage() {
  const [params, setParams] = useSearchParams();
  const { data, error } = useLoad<JobPage>(`/jobs?${params}`);
  const status = params.get("status");
  const overdue = params.has("overdue");
  const q = params.get("q") ?? "";

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
  }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    update({ q: String(new FormData(event.currentTarget).get("q")).trim() });
  }

  return (
    <>
      <h1>Jobs</h1>
      <div className="toolbar">
        <div className="filters" role="group" aria-label="Filter jobs">
          <button aria-pressed={!status && !overdue} onClick={() => update({ status: null, overdue: null })}>All</button>
          {STATUS_ORDER.map((s) => (
            <button key={s} aria-pressed={status === s} onClick={() => update({ status: s, overdue: null })}>{STATUS_LABEL[s]}</button>
          ))}
          <button aria-pressed={overdue} onClick={() => update({ status: null, overdue: "1" })}>Overdue</button>
        </div>
        <form className="search" onSubmit={search} role="search">
          <input key={q} name="q" type="search" defaultValue={q} maxLength={80} aria-label="Search jobs" placeholder="Name, device or code" />
          <button>Search</button>
        </form>
      </div>
      {error ? <ErrorNote>{error.message}</ErrorNote> : !data ? <Loading /> : data.jobs.length === 0 ? (
        <div className="panel empty">
          <p>No jobs match. Try another filter or search.</p>
          <button onClick={() => setParams({})}>Show all jobs</button>
        </div>
      ) : (
        <>
          <ul className="jobs">
            {data.jobs.map((job) => (
              <li key={job._id}>
                <Link to={`/jobs/${job._id}`}>
                  <span className="job-main"><strong>{job.device}</strong><span>{job.customer.name}</span></span>
                  <code>{job.code}</code>
                  <span className={`due ${isOverdue(job) ? "late" : ""}`}>{isOverdue(job) ? "Overdue, " : "Due "}{date(job.dueAt)}</span>
                  <span className="price">{job.price === null ? "No price" : money(job.price)}</span>
                  <StatusBadge status={job.status} />
                </Link>
              </li>
            ))}
          </ul>
          <div className="pager">
            <button disabled={data.page <= 1} onClick={() => update({ page: String(data.page - 1) })}>Previous</button>
            <span>Page {data.page} of {data.pages} ({data.total} jobs)</span>
            <button disabled={data.page >= data.pages} onClick={() => update({ page: String(data.page + 1) })}>Next</button>
          </div>
        </>
      )}
    </>
  );
}

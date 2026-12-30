import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { api, ApiError, useLoad, type Job, type Status } from "../api.ts";
import { useSession } from "../main.tsx";
import { date, dateTime, ErrorNote, Field, isOverdue, Loading, money, STATUS_LABEL, STATUS_ORDER, Steps } from "../ui.tsx";

const NEXT_ACTION: Partial<Record<Status, string>> = {
  new: "Start repair",
  in_progress: "Mark as ready",
  ready: "Mark as collected",
};

export function JobPage() {
  const { id } = useParams();
  const { session } = useSession();
  const { data: job, error, setData, reload } = useLoad<Job>(`/jobs/${id}`);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");

  if (error) return <><ErrorNote>{error.message}</ErrorNote><Link to="/jobs">Back to jobs</Link></>;
  if (!job) return <Loading />;

  async function save(path: string, method: string, body: unknown): Promise<boolean> {
    setBusy(true);
    setSaveError("");
    try {
      setData(await api<Job>(`/jobs/${id}${path}`, method, body));
      return true;
    } catch (err) {
      setSaveError((err as ApiError).message);
      if ((err as ApiError).status === 409) reload();
      return false;
    } finally {
      setBusy(false);
    }
  }

  const position = STATUS_ORDER.indexOf(job.status);
  const next = STATUS_ORDER[position + 1];
  const previous = STATUS_ORDER[position - 1];
  const move = (to: Status) => save("/status", "PATCH", { from: job.status, to });

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await save("/notes", "POST", { text: new FormData(form).get("text") })) form.reset();
  }
  function setPrice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("price"));
    save("/price", "PATCH", { price: value === "" ? null : Number(value) });
  }

  return (
    <>
      <p><Link to="/jobs">Back to jobs</Link></p>
      <div className="job-head">
        <div>
          <p className="ticket">{job.code}</p>
          <h1>{job.device}</h1>
        </div>
        <div className="actions">
          {previous && <button disabled={busy} onClick={() => move(previous)}>Move back to {STATUS_LABEL[previous].toLowerCase()}</button>}
          {next && <button className="primary" disabled={busy} onClick={() => move(next)}>{NEXT_ACTION[job.status]}</button>}
        </div>
      </div>
      <Steps status={job.status} />
      {saveError && <ErrorNote>{saveError}</ErrorNote>}

      <div className="split wide-left">
        <div>
          <section className="panel">
            <h2>Problem</h2>
            <p className="prewrap">{job.problem}</p>
            <dl>
              <dt>Received</dt><dd>{dateTime(job.receivedAt)}</dd>
              <dt>Due</dt><dd className={isOverdue(job) ? "late" : ""}>{date(job.dueAt)}{isOverdue(job) && " (overdue)"}</dd>
            </dl>
          </section>
          <section className="panel">
            <h2>Notes</h2>
            {job.notes.length === 0 && <p className="muted">No notes yet.</p>}
            <ul className="notes">
              {job.notes.map((n) => <li key={n._id}><p className="prewrap">{n.text}</p><small>{n.by}, {dateTime(n.at)}</small></li>)}
            </ul>
            <form onSubmit={addNote}>
              <Field label="Add a note"><textarea name="text" required maxLength={1000} rows={2} /></Field>
              <button disabled={busy}>Save note</button>
            </form>
          </section>
        </div>
        <div>
          <section className="panel">
            <h2>Customer</h2>
            <p><strong>{job.customer.name}</strong><br />{job.customer.phone}{job.customer.email && <><br />{job.customer.email}</>}</p>
          </section>
          <section className="panel">
            <h2>Price</h2>
            {session?.role === "owner" ? (
              <form className="inline" onSubmit={setPrice}>
                <Field label="Amount in USD"><input key={job.price} name="price" type="number" min="0" max="100000" step="0.01" defaultValue={job.price ?? ""} /></Field>
                <button disabled={busy}>Save price</button>
              </form>
            ) : (
              <p>{job.price === null ? "The owner hasn't set a price yet." : money(job.price)}</p>
            )}
          </section>
          <section className="panel">
            <h2>History</h2>
            <ul className="timeline">
              {job.history.toReversed().map((h) => (
                <li key={h._id}><strong>{STATUS_LABEL[h.status]}</strong><span>{h.by}, {dateTime(h.at)}</span></li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}

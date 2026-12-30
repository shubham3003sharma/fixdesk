import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { api, ApiError, useLoad, type Role, type Session, type Tracking } from "../api.ts";
import { useSession } from "../main.tsx";
import { date, dateTime, ErrorNote, Field, Loading, STATUS_LABEL, Steps } from "../ui.tsx";

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError>();
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (err) {
      setError(err as ApiError);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

function DemoButtons() {
  const { setSession } = useSession();
  const navigate = useNavigate();
  const { busy, error, run } = useSubmit();
  const enter = (role: Role) =>
    run(async () => {
      setSession(await api<Session>("/demo-login", "POST", { role }));
      navigate("/dashboard");
    });
  return (
    <>
      <div className="actions">
        <button className="primary" disabled={busy} onClick={() => enter("owner")}>Try the demo as owner</button>
        <button disabled={busy} onClick={() => enter("technician")}>Try it as technician</button>
      </div>
      {error && <ErrorNote>{error.message}</ErrorNote>}
    </>
  );
}

export function RequestPage() {
  const [code, setCode] = useState<string>();
  const { busy, error, run } = useSubmit();
  const { session } = useSession();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    run(async () => setCode((await api<{ code: string }>("/requests", "POST", body)).code));
  }

  return (
    <div className="split">
      <section>
        <h1>Phone or laptop broken? Tell us what happened.</h1>
        <p className="lead">Send the details, get a tracking code, and check your repair at any time.</p>
        <div className="panel tint">
          <h2>Looking around?</h2>
          <p>See the staff side: dashboard, job list and repair history. No account needed.</p>
          {session ? <Link className="button primary" to="/dashboard">Open the dashboard</Link> : <DemoButtons />}
        </div>
      </section>

      {code ? (
        <section className="panel" role="status">
          <h2>We've got your request</h2>
          <p>Keep this code. You'll need it to check your repair.</p>
          <p className="ticket">{code}</p>
          <div className="actions">
            <Link className="button primary" to={`/track/${code}`}>Track this repair</Link>
            <button onClick={() => setCode(undefined)}>Send another</button>
          </div>
        </section>
      ) : (
        <form className="panel" onSubmit={submit}>
          <h2>Request a repair</h2>
          <Field label="Your name" error={error?.fields.name}><input name="name" required maxLength={80} autoComplete="name" /></Field>
          <Field label="Phone" error={error?.fields.phone}><input name="phone" type="tel" required maxLength={30} autoComplete="tel" /></Field>
          <Field label="Email (optional)" error={error?.fields.email}><input name="email" type="email" maxLength={120} autoComplete="email" /></Field>
          <Field label="Device" error={error?.fields.device}><input name="device" required maxLength={80} placeholder="iPhone 14" /></Field>
          <Field label="What's wrong?" error={error?.fields.problem}><textarea name="problem" required maxLength={1000} rows={4} /></Field>
          <p className="muted small">This is a demo, so please don't enter real contact details.</p>
          {error && <ErrorNote>{error.message}</ErrorNote>}
          <button className="primary" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
        </form>
      )}
    </div>
  );
}

function TrackResult({ code }: { code: string }) {
  const { data, error } = useLoad<Tracking>(`/track/${encodeURIComponent(code)}`);
  if (error) return <ErrorNote>{error.message}</ErrorNote>;
  if (!data) return <Loading />;
  const finished = data.status === "ready" || data.status === "collected";
  return (
    <section className="panel">
      <p className="ticket">{data.code}</p>
      <h2>{data.device}</h2>
      <Steps status={data.status} />
      <p>{finished ? (data.status === "ready" ? "Your repair is ready to collect." : "This repair has been collected.") : `Expected by ${date(data.dueAt)}.`}</p>
      <ul className="timeline">
        {data.history.toReversed().map((h) => (
          <li key={h.at + h.status}><strong>{STATUS_LABEL[h.status]}</strong><span>{dateTime(h.at)}</span></li>
        ))}
      </ul>
    </section>
  );
}

export function TrackPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("code")).trim();
    if (value) navigate(`/track/${encodeURIComponent(value)}`);
  }
  return (
    <div className="narrow">
      <h1>Track your repair</h1>
      <form className="inline" onSubmit={submit}>
        <Field label="Tracking code"><input key={code} name="code" defaultValue={code} required maxLength={20} placeholder="FD-" /></Field>
        <button className="primary">Check status</button>
      </form>
      {code && <TrackResult key={code} code={code} />}
    </div>
  );
}

export function SignInPage() {
  const { session, setSession } = useSession();
  const { busy, error, run } = useSubmit();
  if (session) return <Navigate to="/dashboard" replace />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    run(async () => setSession(await api<Session>("/login", "POST", body)));
  }
  return (
    <div className="narrow">
      <h1>Staff sign in</h1>
      <div className="panel tint">
        <p>Just visiting? Go straight in with sample data.</p>
        <DemoButtons />
      </div>
      <form className="panel" onSubmit={submit}>
        <Field label="Email"><input name="email" type="email" required autoComplete="username" /></Field>
        <Field label="Password"><input name="password" type="password" required autoComplete="current-password" /></Field>
        {error && <ErrorNote>{error.message}</ErrorNote>}
        <button className="primary" disabled={busy}>Sign in</button>
      </form>
    </div>
  );
}

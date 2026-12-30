import { Link } from "react-router";
import { useLoad, type Dashboard } from "../api.ts";
import { useSession } from "../main.tsx";
import { date, ErrorNote, Loading, money, STATUS_LABEL, STATUS_ORDER } from "../ui.tsx";

function Chart({ days }: { days: Dashboard["receivedPerDay"] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  return (
    <section className="panel">
      <h2>Repairs received, last 14 days</h2>
      <div className="chart" role="img" aria-label={`${total} repairs received in the last 14 days`}>
        {days.map((d, i) => (
          <div key={d.date} className="bar">
            <div className="track"><i style={{ height: `${(d.count / max) * 100}%` }}><span>{d.count || ""}</span></i></div>
            <small className={i % 2 ? "alt" : ""}>{date(d.date)}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DashboardPage() {
  const { session } = useSession();
  const { data, error } = useLoad<Dashboard>("/dashboard");
  if (error) return <ErrorNote>{error.message}</ErrorNote>;
  if (!data) return <Loading />;
  return (
    <>
      <h1>Good to see you, {session?.name.split(" ")[0]}</h1>
      <div className="stats">
        <Link to="/jobs"><strong>{data.open}</strong>Open jobs</Link>
        <Link to="/jobs?overdue=1" className={data.overdue ? "alert" : ""}><strong>{data.overdue}</strong>Overdue</Link>
        <div><strong>{data.finishedThisWeek}</strong>Finished in 7 days</div>
        {data.revenue30Days !== undefined && <div><strong>{money(data.revenue30Days)}</strong>Revenue, 30 days</div>}
      </div>
      <div className="split wide-left">
        <Chart days={data.receivedPerDay} />
        <section className="panel">
          <h2>Jobs by status</h2>
          <ul className="status-list">
            {STATUS_ORDER.map((s) => (
              <li key={s}><Link to={`/jobs?status=${s}`}><span className={`badge ${s}`}>{STATUS_LABEL[s]}</span><strong>{data.byStatus[s]}</strong></Link></li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

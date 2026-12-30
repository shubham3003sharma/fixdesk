import { createContext, StrictMode, useContext, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useNavigate } from "react-router";
import { api, type Session } from "./api.ts";
import { DashboardPage } from "./pages/dashboard.tsx";
import { JobPage } from "./pages/job.tsx";
import { JobsPage } from "./pages/jobs.tsx";
import { RequestPage, SignInPage, TrackPage } from "./pages/public.tsx";
import { Loading } from "./ui.tsx";
import "./styles.css";

const SessionContext = createContext<{
  session: Session | null;
  setSession: (session: Session | null) => void;
}>({ session: null, setSession: () => {} });
export const useSession = () => useContext(SessionContext);

function Layout() {
  const { session, setSession } = useSession();
  const navigate = useNavigate();

  async function signOut() {
    await api("/logout", "POST").catch(() => {});
    setSession(null);
    navigate("/");
  }

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand"><img src="/icon.svg" alt="" width="26" height="26" />FixDesk</Link>
        <nav>
          {session ? (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/jobs">Jobs</NavLink>
              <button className="link" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <NavLink to="/" end>Book a repair</NavLink>
              <NavLink to="/track">Track</NavLink>
              <NavLink to="/sign-in">Staff</NavLink>
            </>
          )}
        </nav>
      </header>
      <main><Outlet /></main>
      <footer>FixDesk is a personal demo project. The shop, people and prices are made up, and data resets regularly.</footer>
    </>
  );
}

function StaffOnly() {
  return useSession().session ? <Outlet /> : <Navigate to="/sign-in" replace />;
}

function App() {
  const [session, setSession] = useState<Session | null>();
  useEffect(() => {
    api<Session>("/me").then(setSession, () => setSession(null));
  }, []);
  if (session === undefined) return <main><Loading /></main>;

  return (
    <SessionContext value={{ session, setSession }}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<RequestPage />} />
            <Route path="track/:code?" element={<TrackPage />} />
            <Route path="sign-in" element={<SignInPage />} />
            <Route element={<StaffOnly />}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="jobs" element={<JobsPage />} />
              <Route path="jobs/:id" element={<JobPage />} />
            </Route>
            <Route path="*" element={<><h1>Page not found</h1><p><Link to="/">Go to the home page</Link></p></>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SessionContext>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);

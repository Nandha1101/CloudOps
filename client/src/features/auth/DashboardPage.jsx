import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import TeamsSection from "../teams/TeamsSection.jsx";
import IncidentsSection from "../incidents/IncidentsSection.jsx";
import DashboardStats from "./DashboardStats.jsx";
import UsersSection from "../users/UsersSection.jsx";

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setError("");
    setIsLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      setError("Logout could not be completed. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-6xl">
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl shadow-slate-950/50 sm:p-8">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">
            Incident Management
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            CloudOps is ready.
          </h1>
          <p className="mt-5 text-lg leading-8 text-slate-300">
            Signed in as <span className="font-semibold text-white">{user.name}</span>
            {" "}({user.role}).
          </p>
          {error && <p className="mt-4 text-sm text-rose-300" role="alert">{error}</p>}
          <button
            className="mt-6 rounded-lg border border-slate-600 px-4 py-2 font-medium text-slate-100 transition hover:border-cyan-400 hover:text-cyan-300 disabled:opacity-60"
            disabled={isLoggingOut}
            onClick={handleLogout}
            type="button"
          >
            {isLoggingOut ? "Signing out..." : "Sign out"}
          </button>
        </section>
        <DashboardStats role={user.role} />
        <TeamsSection role={user.role} />
        <IncidentsSection role={user.role} />
        <UsersSection role={user.role} />
      </div>
    </main>
  );
}

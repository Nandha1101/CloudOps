import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../components/feedback/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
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
  const [activeSection, setActiveSection] = useState("overview");

  const navItems = [
    ["overview", "Overview"],
    ["incidents", "Incidents"],
    ["teams", "Teams"],
    ...(user.role === "admin" ? [["users", "Users"]] : [])
  ];

  useEffect(() => {
    const ids = navItems.map(([id]) => id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!elements.length || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setActiveSection(visible.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [user.role]);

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
      <div className="mx-auto w-full max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">CloudOps · Incident Management</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Operations dashboard</h1>
            <p className="mt-1 text-sm text-slate-400">
              Signed in as <span className="font-medium text-slate-200">{user.name}</span>
              {" "}· <span className="capitalize">{user.role}</span>
            </p>
          </div>
          <Button
            disabled={isLoggingOut}
            onClick={handleLogout}
            variant="secondary"
          >
            {isLoggingOut ? "Signing out..." : "Sign out"}
          </Button>
        </header>
        {error && <Alert className="mt-4">{error}</Alert>}

        <div className="mt-5 grid gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <nav aria-label="Dashboard navigation" className="h-fit rounded-2xl border border-slate-800 bg-slate-900 p-3 lg:sticky lg:top-5">
            <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Workspace</p>
            <div className="flex gap-2 overflow-x-auto lg:flex-col">
              {navItems.map(([id, label]) => {
                const isActive = activeSection === id;
                return (
                  <a
                    aria-current={isActive ? "location" : undefined}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? "bg-slate-800 text-cyan-300"
                        : "text-slate-300 hover:bg-slate-800/60 hover:text-cyan-300"
                    }`}
                    href={`#${id}`}
                    key={id}
                    onClick={() => setActiveSection(id)}
                  >
                    {label}
                  </a>
                );
              })}
            </div>
          </nav>

          <div className="min-w-0">
            <div id="overview" className="scroll-mt-5">
              <DashboardStats role={user.role} />
            </div>
            <div id="incidents" className="scroll-mt-5">
              <IncidentsSection role={user.role} />
            </div>
            <div id="teams" className="scroll-mt-5">
              <TeamsSection role={user.role} />
            </div>
            {user.role === "admin" && (
              <div id="users" className="scroll-mt-5">
                <UsersSection role={user.role} />
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

import { useEffect, useState } from "react";
import Alert from "../../components/feedback/Alert.jsx";
import { SectionCard, SectionHeader } from "../../components/ui/SectionCard.jsx";
import { apiRequest } from "../../lib/api.js";

const statusLabels = {
  open: "Open",
  acknowledged: "Acknowledged",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed"
};

function StatCard({ label, value, tone = "cyan" }) {
  const toneClasses = {
    cyan: "text-cyan-300",
    amber: "text-amber-300",
    rose: "text-rose-300",
    emerald: "text-emerald-300",
    violet: "text-violet-300"
  };
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className={`mt-2 text-2xl font-bold ${toneClasses[tone]}`}>{value}</p>
    </div>
  );
}

export default function DashboardStats({ role }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadStats() {
      try {
        const response = await apiRequest("/dashboard/stats");
        if (active) {
          setStats(response.data.stats);
          setError("");
        }
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load statistics");
      }
    }

    loadStats();
    window.addEventListener("cloudops:api-write", loadStats);
    return () => {
      active = false;
      window.removeEventListener("cloudops:api-write", loadStats);
    };
  }, []);

  return (
    <SectionCard aria-label="Dashboard statistics" className="mt-0">
      <SectionHeader
        eyebrow="Overview"
        subtitle={role === "admin" ? "Organization-wide totals" : "Incidents assigned to you"}
        title="At a glance"
      />
      {error ? (
        <Alert className="mt-4">{error}</Alert>
      ) : !stats ? (
        <p className="mt-4 text-sm text-slate-400" role="status">Loading dashboard statistics...</p>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard label="Total incidents" value={stats.incidents.total} />
          {Object.entries(statusLabels).map(([key, label]) => (
            <StatCard key={key} label={label} value={stats.incidents.byStatus[key]} />
          ))}
          <StatCard label="Critical priority" value={stats.incidents.byPriority.critical} tone="rose" />
          <StatCard label="High priority" value={stats.incidents.byPriority.high} tone="amber" />
          <StatCard label="Teams" value={stats.teams} tone="violet" />
          {role === "admin" && <StatCard label="Users" value={stats.users} tone="emerald" />}
        </div>
      )}
    </SectionCard>
  );
}

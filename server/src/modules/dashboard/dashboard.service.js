import Incident from "../incidents/incident.model.js";
import Team from "../teams/team.model.js";
import User from "../users/user.model.js";

const incidentStatuses = [
  "open",
  "acknowledged",
  "in_progress",
  "resolved",
  "closed"
];

export async function getDashboardStats(user) {
  const incidentScope = user.role === "admin"
    ? {}
    : { assignedResponder: user._id };
  const incidentCounts = await Promise.all([
    Incident.countDocuments(incidentScope),
    ...incidentStatuses.map((status) =>
      Incident.countDocuments({ ...incidentScope, status })
    ),
    Incident.countDocuments({ ...incidentScope, priority: "critical" }),
    Incident.countDocuments({ ...incidentScope, priority: "high" })
  ]);
  const [total, ...counts] = incidentCounts;
  const stats = {
    incidents: {
      total,
      byStatus: Object.fromEntries(
        incidentStatuses.map((status, index) => [status, counts[index]])
      ),
      byPriority: {
        critical: counts[incidentStatuses.length],
        high: counts[incidentStatuses.length + 1]
      }
    }
  };

  if (user.role === "admin") {
    const [teams, users] = await Promise.all([
      Team.countDocuments(),
      User.countDocuments()
    ]);
    stats.teams = teams;
    stats.users = users;
  } else {
    stats.teams = await Team.countDocuments({
      members: user._id,
      isActive: true
    });
  }

  return stats;
}

import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../lib/api.js";

const priorities = ["low", "medium", "high", "critical"];
const statuses = ["open", "acknowledged", "in_progress", "resolved", "closed"];

const priorityClasses = {
  low: "bg-slate-700 text-slate-200",
  medium: "bg-sky-500/15 text-sky-300",
  high: "bg-amber-500/15 text-amber-300",
  critical: "bg-rose-500/15 text-rose-300"
};

const statusClasses = {
  open: "bg-slate-700 text-slate-200",
  acknowledged: "bg-sky-500/15 text-sky-300",
  in_progress: "bg-violet-500/15 text-violet-300",
  resolved: "bg-emerald-500/15 text-emerald-300",
  closed: "bg-slate-700 text-slate-400"
};

function formatLabel(value) {
  return value.replaceAll("_", " ");
}

function emptyForm() {
  return {
    title: "",
    description: "",
    priority: "medium",
    status: "open",
    assignedTeam: "",
    assignedResponder: ""
  };
}

export default function IncidentsSection({ role }) {
  const isAdmin = role === "admin";
  const [incidents, setIncidents] = useState([]);
  const [teams, setTeams] = useState([]);
  const [responders, setResponders] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [commentText, setCommentText] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const eligibleResponders = useMemo(() => {
    const team = teams.find((item) => item._id === form.assignedTeam);
    if (!team) return [];
    const memberIds = new Set(team.members.map((member) => member._id));
    return responders.filter((responder) => memberIds.has(responder._id));
  }, [teams, responders, form.assignedTeam]);

  async function loadIncidents(filters = {}) {
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.status) params.set("status", filters.status);
    if (filters.priority) params.set("priority", filters.priority);
    params.set("page", "1");
    params.set("limit", "50");
    const suffix = params.toString();
    const response = await apiRequest(`/incidents?${suffix}`);
    setIncidents(response.data.incidents);
  }

  async function loadSupportingData() {
    if (!isAdmin) return;
    const [teamResponse, userResponse] = await Promise.all([
      apiRequest("/teams"),
      apiRequest("/users")
    ]);
    setTeams(teamResponse.data.teams.filter((team) => team.isActive));
    setResponders(
      userResponse.data.users.filter(
        (user) => user.role === "responder" && user.isActive
      )
    );
  }

  async function refresh() {
    setError("");
    try {
      await Promise.all([
        loadIncidents({ search, status: statusFilter, priority: priorityFilter }),
        loadSupportingData()
      ]);
    } catch (requestError) {
      setError(requestError.message || "Unable to load incidents");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, [role]);

  async function perform(action) {
    setError("");
    try {
      await action();
      await refresh();
      if (selectedIncident) {
        const response = await apiRequest(`/incidents/${selectedIncident._id}`);
        setSelectedIncident(response.data.incident);
      }
    } catch (requestError) {
      setError(requestError.message || "The incident request failed");
    }
  }

  async function openIncident(id) {
    setError("");
    try {
      const response = await apiRequest(`/incidents/${id}`);
      setSelectedIncident(response.data.incident);
      setEditing(false);
    } catch (requestError) {
      setError(requestError.message || "Unable to load incident details");
    }
  }

  function startCreate() {
    setSelectedIncident(null);
    setEditing(false);
    setForm(emptyForm());
  }

  function startEdit() {
    setForm({
      title: selectedIncident.title,
      description: selectedIncident.description,
      priority: selectedIncident.priority,
      status: selectedIncident.status,
      assignedTeam: selectedIncident.assignedTeam?._id ?? "",
      assignedResponder: selectedIncident.assignedResponder?._id ?? ""
    });
    setEditing(true);
  }

  async function saveIncident(event) {
    event.preventDefault();
    const body = {
      title: form.title,
      description: form.description,
      priority: form.priority,
      ...(editing ? { status: form.status } : {}),
      assignedTeam: form.assignedTeam || null,
      assignedResponder: form.assignedResponder || null
    };
    await perform(async () => {
      if (selectedIncident && editing) {
        await apiRequest(`/incidents/${selectedIncident._id}`, {
          method: "PATCH",
          body
        });
        setEditing(false);
      } else {
        const response = await apiRequest("/incidents", {
          method: "POST",
          body
        });
        setSelectedIncident(response.data.incident);
      }
    });
  }

  async function saveStatus(status) {
    if (!selectedIncident) return;
    await perform(() =>
      apiRequest(`/incidents/${selectedIncident._id}/status`, {
        method: "PATCH",
        body: { status }
      })
    );
  }

  async function addComment(event) {
    event.preventDefault();
    if (!selectedIncident || !commentText.trim()) return;
    const content = commentText;
    await perform(async () => {
      await apiRequest(`/incidents/${selectedIncident._id}/comments`, {
        method: "POST",
        body: { content }
      });
      setCommentText("");
    });
  }

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "assignedTeam" ? { assignedResponder: "" } : {})
    }));
  }

  const incidentFormVisible = isAdmin && (!selectedIncident || editing);

  return (
    <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">
            Operations
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white">Incidents</h2>
        </div>
        {isAdmin && (
          <button
            className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            onClick={startCreate}
            type="button"
          >
            New incident
          </button>
        )}
      </div>

      {error && <p className="mt-4 text-sm text-rose-300" role="alert">{error}</p>}

      <form
        className="mt-5 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          refresh();
        }}
      >
        <input
          aria-label="Search incidents"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search title or description"
          value={search}
        />
        <select
          aria-label="Filter by status"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          onChange={(event) => setStatusFilter(event.target.value)}
          value={statusFilter}
        >
          <option value="">All statuses</option>
          {statuses.map((status) => (
            <option key={status} value={status}>{formatLabel(status)}</option>
          ))}
        </select>
        <select
          aria-label="Filter by priority"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          onChange={(event) => setPriorityFilter(event.target.value)}
          value={priorityFilter}
        >
          <option value="">All priorities</option>
          {priorities.map((priority) => (
            <option key={priority} value={priority}>{priority}</option>
          ))}
        </select>
        <button className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-cyan-400" type="submit">
          Filter
        </button>
      </form>

      {incidentFormVisible && (
        <form className="mt-5 grid gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4" onSubmit={saveIncident}>
          <h3 className="font-semibold text-white">
            {editing ? "Edit incident" : "Create incident"}
          </h3>
          <input
            aria-label="Incident title"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
            maxLength={200}
            onChange={(event) => updateForm("title", event.target.value)}
            placeholder="Title"
            required
            value={form.title}
          />
          <textarea
            aria-label="Incident description"
            className="min-h-24 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
            maxLength={5000}
            onChange={(event) => updateForm("description", event.target.value)}
            placeholder="Description"
            required
            value={form.description}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              aria-label="Incident priority"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
              onChange={(event) => updateForm("priority", event.target.value)}
              value={form.priority}
            >
              {priorities.map((priority) => (
                <option key={priority} value={priority}>{priority}</option>
              ))}
            </select>
            <select
              aria-label="Assigned team"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
              onChange={(event) => updateForm("assignedTeam", event.target.value)}
              value={form.assignedTeam}
            >
              <option value="">No team assigned</option>
              {teams.map((team) => (
                <option key={team._id} value={team._id}>{team.name}</option>
              ))}
            </select>
            <select
              aria-label="Assigned responder"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 disabled:opacity-50"
              disabled={!form.assignedTeam}
              onChange={(event) => updateForm("assignedResponder", event.target.value)}
              value={form.assignedResponder}
            >
              <option value="">No responder assigned</option>
              {eligibleResponders.map((responder) => (
                <option key={responder._id} value={responder._id}>{responder.name}</option>
              ))}
            </select>
          </div>
          {editing && (
            <label className="block text-sm text-slate-300">
              Status
              <select
                className="mt-2 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
                onChange={(event) => updateForm("status", event.target.value)}
                value={form.status}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>{formatLabel(status)}</option>
                ))}
              </select>
            </label>
          )}
          <div className="flex gap-2">
            <button className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400" type="submit">
              {editing ? "Save changes" : "Create"}
            </button>
            <button
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200"
              onClick={() => setEditing(false)}
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="mt-5 text-sm text-slate-400">Loading incidents...</p>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <div className="overflow-hidden rounded-xl border border-slate-800">
            {incidents.length === 0 ? (
              <p className="p-4 text-sm text-slate-400">No incidents found.</p>
            ) : (
              <ul className="divide-y divide-slate-800">
                {incidents.map((incident) => (
                  <li key={incident._id}>
                    <button
                      className={`w-full p-4 text-left transition hover:bg-slate-800/60 ${selectedIncident?._id === incident._id ? "bg-slate-800/60" : ""}`}
                      onClick={() => openIncident(incident._id)}
                      type="button"
                    >
                      <span className="block font-semibold text-white">{incident.title}</span>
                      <span className="mt-2 flex flex-wrap gap-2 text-xs">
                        <span className={`rounded-full px-2 py-1 capitalize ${priorityClasses[incident.priority]}`}>{incident.priority}</span>
                        <span className={`rounded-full px-2 py-1 capitalize ${statusClasses[incident.status]}`}>{formatLabel(incident.status)}</span>
                      </span>
                      <span className="mt-2 block text-xs text-slate-500">
                        Updated {new Date(incident.updatedAt).toLocaleString()}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {selectedIncident && (
            <article className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-white">{selectedIncident.title}</h3>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className={`rounded-full px-2 py-1 capitalize ${priorityClasses[selectedIncident.priority]}`}>{selectedIncident.priority}</span>
                    <span className={`rounded-full px-2 py-1 capitalize ${statusClasses[selectedIncident.status]}`}>{formatLabel(selectedIncident.status)}</span>
                  </div>
                </div>
                {isAdmin && (
                  <button className="text-sm text-cyan-300 hover:text-cyan-200" onClick={startEdit} type="button">
                    Edit
                  </button>
                )}
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">{selectedIncident.description}</p>
              <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Reporter</dt>
                  <dd className="text-slate-200">{selectedIncident.reporter?.name ?? "Unknown"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Assigned team</dt>
                  <dd className="text-slate-200">{selectedIncident.assignedTeam?.name ?? "Unassigned"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Assigned responder</dt>
                  <dd className="text-slate-200">{selectedIncident.assignedResponder?.name ?? "Unassigned"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Created</dt>
                  <dd className="text-slate-200">{new Date(selectedIncident.createdAt).toLocaleString()}</dd>
                </div>
              </dl>
              {!isAdmin && (
                <label className="mt-5 block text-sm text-slate-300">
                  Update status
                  <select
                    className="mt-2 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
                    onChange={(event) => saveStatus(event.target.value)}
                    value={selectedIncident.status}
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>{formatLabel(status)}</option>
                    ))}
                  </select>
                </label>
              )}
              <section className="mt-6 border-t border-slate-800 pt-5">
                <h4 className="font-semibold text-white">Activity</h4>
                {selectedIncident.activities?.length ? (
                  <ol className="mt-3 space-y-3">
                    {[...selectedIncident.activities]
                      .sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt))
                      .map((activity) => (
                        <li className="border-l-2 border-cyan-500/40 pl-3" key={activity._id}>
                          <p className="text-sm text-slate-200">{activity.description}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {activity.actor?.name ?? "Unknown"} · {new Date(activity.createdAt).toLocaleString()}
                          </p>
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">No activity recorded.</p>
                )}
              </section>

              <section className="mt-6 border-t border-slate-800 pt-5">
                <h4 className="font-semibold text-white">Comments</h4>
                {selectedIncident.comments?.length ? (
                  <ol className="mt-3 space-y-3">
                    {[...selectedIncident.comments]
                      .sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt))
                      .map((comment) => (
                        <li className="rounded-lg bg-slate-900 p-3" key={comment._id}>
                          <p className="whitespace-pre-wrap text-sm text-slate-200">{comment.content}</p>
                          <p className="mt-2 text-xs text-slate-500">
                            {comment.author?.name ?? "Unknown"} · {new Date(comment.createdAt).toLocaleString()}
                          </p>
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">No comments yet.</p>
                )}
                <form className="mt-4 space-y-2" onSubmit={addComment}>
                  <textarea
                    aria-label="Add incident comment"
                    className="min-h-20 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
                    maxLength={5000}
                    onChange={(event) => setCommentText(event.target.value)}
                    placeholder="Write a comment..."
                    required
                    value={commentText}
                  />
                  <button
                    className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-cyan-400"
                    type="submit"
                  >
                    Add comment
                  </button>
                </form>
              </section>
            </article>
          )}
        </div>
      )}
    </section>
  );
}

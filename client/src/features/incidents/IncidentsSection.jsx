import { useEffect, useMemo, useState } from "react";
import Alert from "../../components/feedback/Alert.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Input, Select, Textarea } from "../../components/ui/FormControls.jsx";
import { SectionCard, SectionHeader } from "../../components/ui/SectionCard.jsx";
import { apiRequest } from "../../lib/api.js";

const priorities = ["low", "medium", "high", "critical"];
const statuses = ["open", "acknowledged", "in_progress", "resolved", "closed"];

const priorityTones = {
  low: "neutral",
  medium: "sky",
  high: "amber",
  critical: "rose"
};

const statusTones = {
  open: "neutral",
  acknowledged: "sky",
  in_progress: "violet",
  resolved: "emerald",
  closed: "muted"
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
    if (!isAdmin) return undefined;

    function handleApiWrite() {
      loadSupportingData().catch((requestError) => {
        setError(requestError.message || "Unable to load teams and responders");
      });
    }

    window.addEventListener("cloudops:api-write", handleApiWrite);
    return () => {
      window.removeEventListener("cloudops:api-write", handleApiWrite);
    };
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
    const hasActiveTeam = Boolean(selectedIncident.assignedTeam?.isActive);
    const hasActiveResponder =
      hasActiveTeam && Boolean(selectedIncident.assignedResponder?.isActive);
    setForm({
      title: selectedIncident.title,
      description: selectedIncident.description,
      priority: selectedIncident.priority,
      status: selectedIncident.status,
      assignedTeam: hasActiveTeam ? selectedIncident.assignedTeam._id : "",
      assignedResponder: hasActiveResponder
        ? selectedIncident.assignedResponder._id
        : ""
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
    <SectionCard>
      <SectionHeader
        action={
          isAdmin && (
            <Button onClick={startCreate} variant="primary">
              New incident
            </Button>
          )
        }
        eyebrow="Operations"
        title="Incidents"
      />

      {error && <Alert className="mt-4">{error}</Alert>}

      <form
        className="mt-5 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          refresh();
        }}
      >
        <Input
          aria-label="Search incidents"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search title or description"
          surface="dark"
          value={search}
        />
        <Select
          aria-label="Filter by status"
          onChange={(event) => setStatusFilter(event.target.value)}
          surface="dark"
          value={statusFilter}
        >
          <option value="">All statuses</option>
          {statuses.map((status) => (
            <option key={status} value={status}>{formatLabel(status)}</option>
          ))}
        </Select>
        <Select
          aria-label="Filter by priority"
          onChange={(event) => setPriorityFilter(event.target.value)}
          surface="dark"
          value={priorityFilter}
        >
          <option value="">All priorities</option>
          {priorities.map((priority) => (
            <option key={priority} value={priority}>{priority}</option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      {incidentFormVisible && (
        <form className="mt-5 grid gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4" onSubmit={saveIncident}>
          <h3 className="font-semibold text-white">
            {editing ? "Edit incident" : "Create incident"}
          </h3>
          <Input
            aria-label="Incident title"
            maxLength={200}
            onChange={(event) => updateForm("title", event.target.value)}
            placeholder="Title"
            required
            surface="card"
            value={form.title}
          />
          <Textarea
            aria-label="Incident description"
            className="min-h-24"
            maxLength={5000}
            onChange={(event) => updateForm("description", event.target.value)}
            placeholder="Description"
            required
            surface="card"
            value={form.description}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              aria-label="Incident priority"
              onChange={(event) => updateForm("priority", event.target.value)}
              surface="card"
              value={form.priority}
            >
              {priorities.map((priority) => (
                <option key={priority} value={priority}>{priority}</option>
              ))}
            </Select>
            <Select
              aria-label="Assigned team"
              onChange={(event) => updateForm("assignedTeam", event.target.value)}
              surface="card"
              value={form.assignedTeam}
            >
              <option value="">No team assigned</option>
              {teams.map((team) => (
                <option key={team._id} value={team._id}>{team.name}</option>
              ))}
            </Select>
            <Select
              aria-label="Assigned responder"
              disabled={!form.assignedTeam}
              onChange={(event) => updateForm("assignedResponder", event.target.value)}
              surface="card"
              value={form.assignedResponder}
            >
              <option value="">No responder assigned</option>
              {eligibleResponders.map((responder) => (
                <option key={responder._id} value={responder._id}>{responder.name}</option>
              ))}
            </Select>
          </div>
          {editing && (
            <label className="block text-sm text-slate-300">
              Status
              <Select
                className="mt-2"
                onChange={(event) => updateForm("status", event.target.value)}
                surface="card"
                value={form.status}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>{formatLabel(status)}</option>
                ))}
              </Select>
            </label>
          )}
          <div className="flex gap-2">
            <Button type="submit" variant="primary">
              {editing ? "Save changes" : "Create"}
            </Button>
            <Button
              onClick={() => {
                if (editing) {
                  setEditing(false);
                } else {
                  setForm(emptyForm());
                }
              }}
              variant="secondary"
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="mt-5 text-sm text-slate-400" role="status">Loading incidents...</p>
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
                      <span className="mt-2 flex flex-wrap gap-2">
                        <Badge className="capitalize" tone={priorityTones[incident.priority]}>{incident.priority}</Badge>
                        <Badge className="capitalize" tone={statusTones[incident.status]}>{formatLabel(incident.status)}</Badge>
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
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge className="capitalize" tone={priorityTones[selectedIncident.priority]}>{selectedIncident.priority}</Badge>
                    <Badge className="capitalize" tone={statusTones[selectedIncident.status]}>{formatLabel(selectedIncident.status)}</Badge>
                  </div>
                </div>
                {isAdmin && (
                  <Button className="px-0 py-0" onClick={startEdit} size="sm" variant="ghost">
                    Edit
                  </Button>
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
                  <Select
                    className="mt-2"
                    onChange={(event) => saveStatus(event.target.value)}
                    surface="card"
                    value={selectedIncident.status}
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>{formatLabel(status)}</option>
                    ))}
                  </Select>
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
                  <Textarea
                    aria-label="Add incident comment"
                    className="min-h-20"
                    maxLength={5000}
                    onChange={(event) => setCommentText(event.target.value)}
                    placeholder="Write a comment..."
                    required
                    surface="card"
                    value={commentText}
                  />
                  <Button size="sm" type="submit" variant="secondary">
                    Add comment
                  </Button>
                </form>
              </section>
            </article>
          )}
        </div>
      )}
    </SectionCard>
  );
}

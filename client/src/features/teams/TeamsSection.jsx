import { useEffect, useState } from "react";
import Alert from "../../components/feedback/Alert.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Input, Select } from "../../components/ui/FormControls.jsx";
import { SectionCard, SectionHeader } from "../../components/ui/SectionCard.jsx";
import { apiRequest } from "../../lib/api.js";

export default function TeamsSection({ role }) {
  const [teams, setTeams] = useState([]);
  const [responders, setResponders] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedUsers, setSelectedUsers] = useState({});
  const [edits, setEdits] = useState({});
  const [savingTeamId, setSavingTeamId] = useState(null);
  const [savedTeamId, setSavedTeamId] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  async function loadTeams() {
    setError("");
    try {
      const [teamResponse, userResponse] = await Promise.all([
        apiRequest("/teams"),
        role === "admin" ? apiRequest("/users") : Promise.resolve(null)
      ]);
      setTeams(teamResponse.data.teams);
      setResponders(
        userResponse?.data.users.filter(
          (user) => user.role === "responder" && user.isActive
        ) ?? []
      );
    } catch (requestError) {
      setError(requestError.message || "Unable to load teams");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadTeams();
    if (role !== "admin") return undefined;

    function handleApiWrite() {
      loadTeams();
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
      await loadTeams();
    } catch (requestError) {
      setError(requestError.message || "The team request failed");
    }
  }

  async function createTeam(event) {
    event.preventDefault();
    await perform(async () => {
      await apiRequest("/teams", {
        method: "POST",
        body: { name, description }
      });
      setName("");
      setDescription("");
    });
  }

  return (
    <SectionCard>
      <SectionHeader
        action={
          <p className="text-sm text-slate-400">
            {role === "admin" ? "Manage responder teams" : "Your assigned teams"}
          </p>
        }
        eyebrow="Workspace"
        title="Teams"
      />

      {error && <Alert className="mt-4">{error}</Alert>}

      {role === "admin" && (
        <form className="mt-5 grid gap-3 sm:grid-cols-[1fr_2fr_auto]" onSubmit={createTeam}>
          <Input
            aria-label="Team name"
            onChange={(event) => setName(event.target.value)}
            placeholder="Team name"
            required
            surface="dark"
            value={name}
          />
          <Input
            aria-label="Team description"
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Description (optional)"
            surface="dark"
            value={description}
          />
          <Button type="submit" variant="primary">
            Create team
          </Button>
        </form>
      )}

      {isLoading ? (
        <p className="mt-5 text-sm text-slate-400" role="status">Loading teams...</p>
      ) : teams.length === 0 ? (
        <p className="mt-5 text-sm text-slate-400">No teams to display.</p>
      ) : (
        <div className="mt-5 grid gap-4">
          {teams.map((team) => {
            const edit = edits[team._id] ?? {
              name: team.name,
              description: team.description ?? ""
            };
            const updateEdit = (field, value) => {
              if (savedTeamId === team._id) setSavedTeamId(null);
              setEdits((current) => ({
                ...current,
                [team._id]: { ...edit, [field]: value }
              }));
            };

            return (
              <article className="rounded-xl border border-slate-800 bg-slate-950/60 p-4" key={team._id}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {role === "admin" ? (
                      <form
                        className="grid items-center gap-2 sm:grid-cols-[1fr_2fr_auto]"
                        onSubmit={async (event) => {
                          event.preventDefault();
                          setSavingTeamId(team._id);
                          setSavedTeamId(null);
                          let saved = false;
                          await perform(async () => {
                            await apiRequest(`/teams/${team._id}`, {
                              method: "PATCH",
                              body: edit
                            });
                            saved = true;
                          });
                          setSavingTeamId(null);
                          if (saved) {
                            setEdits((current) => {
                              const next = { ...current };
                              delete next[team._id];
                              return next;
                            });
                            setSavedTeamId(team._id);
                          }
                        }}
                      >
                        <Input
                          aria-label={`${team.name} name`}
                          onChange={(event) => updateEdit("name", event.target.value)}
                          required
                          size="sm"
                          surface="card"
                          value={edit.name}
                        />
                        <Input
                          aria-label={`${team.name} description`}
                          onChange={(event) => updateEdit("description", event.target.value)}
                          size="sm"
                          surface="card"
                          value={edit.description}
                        />
                        <div className="flex items-center gap-2">
                          <Button
                            disabled={savingTeamId === team._id}
                            size="sm"
                            type="submit"
                            variant="outline-cyan"
                          >
                            {savingTeamId === team._id ? "Saving..." : "Save"}
                          </Button>
                          {savedTeamId === team._id && (
                            <span className="text-xs font-medium text-emerald-300" role="status">
                              Saved
                            </span>
                          )}
                        </div>
                      </form>
                    ) : (
                      <>
                        <h3 className="font-semibold text-white">{team.name}</h3>
                        <p className="mt-1 text-sm text-slate-400">{team.description || "No description"}</p>
                      </>
                    )}
                  </div>
                  {role === "admin" && (
                    <Button
                      onClick={() =>
                        perform(() =>
                          apiRequest(`/teams/${team._id}/status`, {
                            method: "PATCH",
                            body: { isActive: !team.isActive }
                          })
                        )
                      }
                      size="sm"
                      variant={team.isActive ? "danger" : "outline-cyan"}
                    >
                      {team.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  )}
                </div>
                {!team.isActive && (
                  <Badge className="mt-2" tone="amber">Inactive</Badge>
                )}

                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Members</p>
                  {team.members.length ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {team.members.map((member) => (
                        <li className="flex items-center gap-1.5 rounded-full bg-slate-800 py-1 pl-3 pr-1.5 text-sm text-slate-200" key={member._id}>
                          <span>{member.name}</span>
                          {role === "admin" && team.isActive && (
                            <button
                              aria-label={`Remove ${member.name} from ${team.name}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-rose-300 transition hover:bg-rose-500/15 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50"
                              onClick={() =>
                                perform(() =>
                                  apiRequest(`/teams/${team._id}/members/${member._id}`, {
                                    method: "DELETE"
                                  })
                                )
                              }
                              type="button"
                            >
                              <span aria-hidden="true">×</span>
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">No members assigned.</p>
                  )}
                </div>

                {role === "admin" && team.isActive && responders.length > 0 && (
                  <form
                    className="mt-4 flex flex-wrap gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const userId = selectedUsers[team._id];
                      if (userId) {
                        perform(() =>
                          apiRequest(`/teams/${team._id}/members`, {
                            method: "POST",
                            body: { userId }
                          })
                        );
                      }
                    }}
                  >
                    <Select
                      aria-label={`Responder to add to ${team.name}`}
                      className="w-auto min-w-44"
                      onChange={(event) =>
                        setSelectedUsers((current) => ({
                          ...current,
                          [team._id]: event.target.value
                        }))
                      }
                      surface="card"
                      value={selectedUsers[team._id] ?? ""}
                    >
                      <option value="">Select responder</option>
                      {responders
                        .filter((user) => !team.members.some((member) => member._id === user._id))
                        .map((user) => (
                          <option key={user._id} value={user._id}>{user.name}</option>
                        ))}
                    </Select>
                    <Button size="sm" type="submit" variant="secondary">
                      Add member
                    </Button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}

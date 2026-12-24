import { useEffect, useState } from "react";
import { apiRequest } from "../../lib/api.js";

export default function TeamsSection({ role }) {
  const [teams, setTeams] = useState([]);
  const [responders, setResponders] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedUsers, setSelectedUsers] = useState({});
  const [edits, setEdits] = useState({});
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
    <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">
            Workspace
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white">Teams</h2>
        </div>
        <p className="text-sm text-slate-400">
          {role === "admin" ? "Manage responder teams" : "Your assigned teams"}
        </p>
      </div>

      {error && <p className="mt-4 text-sm text-rose-300" role="alert">{error}</p>}

      {role === "admin" && (
        <form className="mt-5 grid gap-3 sm:grid-cols-[1fr_2fr_auto]" onSubmit={createTeam}>
          <input
            aria-label="Team name"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            onChange={(event) => setName(event.target.value)}
            placeholder="Team name"
            required
            value={name}
          />
          <input
            aria-label="Team description"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Description (optional)"
            value={description}
          />
          <button className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400" type="submit">
            Create team
          </button>
        </form>
      )}

      {isLoading ? (
        <p className="mt-5 text-sm text-slate-400">Loading teams...</p>
      ) : teams.length === 0 ? (
        <p className="mt-5 text-sm text-slate-400">No teams to display.</p>
      ) : (
        <div className="mt-5 grid gap-4">
          {teams.map((team) => {
            const edit = edits[team._id] ?? {
              name: team.name,
              description: team.description ?? ""
            };
            const updateEdit = (field, value) =>
              setEdits((current) => ({
                ...current,
                [team._id]: { ...edit, [field]: value }
              }));

            return (
              <article className="rounded-xl border border-slate-800 bg-slate-950/60 p-4" key={team._id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {role === "admin" ? (
                      <form
                        className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]"
                        onSubmit={(event) => {
                          event.preventDefault();
                          perform(() =>
                            apiRequest(`/teams/${team._id}`, {
                              method: "PATCH",
                              body: edit
                            })
                          );
                        }}
                      >
                        <input
                          aria-label={`${team.name} name`}
                          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                          onChange={(event) => updateEdit("name", event.target.value)}
                          required
                          value={edit.name}
                        />
                        <input
                          aria-label={`${team.name} description`}
                          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                          onChange={(event) => updateEdit("description", event.target.value)}
                          value={edit.description}
                        />
                        <button className="text-sm font-medium text-cyan-300 hover:text-cyan-200" type="submit">
                          Save
                        </button>
                      </form>
                    ) : (
                      <>
                        <h3 className="font-semibold text-white">{team.name}</h3>
                        <p className="mt-1 text-sm text-slate-400">{team.description || "No description"}</p>
                      </>
                    )}
                    {!team.isActive && (
                      <span className="mt-2 inline-block text-xs font-medium text-amber-300">Inactive</span>
                    )}
                  </div>
                  {role === "admin" && team.isActive && (
                    <button
                      className="text-sm text-rose-300 hover:text-rose-200"
                      onClick={() =>
                        perform(() =>
                          apiRequest(`/teams/${team._id}/status`, {
                            method: "PATCH",
                            body: { isActive: false }
                          })
                        )
                      }
                      type="button"
                    >
                      Deactivate
                    </button>
                  )}
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Members</p>
                  {team.members.length ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {team.members.map((member) => (
                        <li className="flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-sm text-slate-200" key={member._id}>
                          {member.name}
                          {role === "admin" && team.isActive && (
                            <button
                              aria-label={`Remove ${member.name}`}
                              className="text-rose-300 hover:text-rose-200"
                              onClick={() =>
                                perform(() =>
                                  apiRequest(`/teams/${team._id}/members/${member._id}`, {
                                    method: "DELETE"
                                  })
                                )
                              }
                              type="button"
                            >
                              ×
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
                    <select
                      aria-label={`Responder to add to ${team.name}`}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
                      onChange={(event) =>
                        setSelectedUsers((current) => ({
                          ...current,
                          [team._id]: event.target.value
                        }))
                      }
                      value={selectedUsers[team._id] ?? ""}
                    >
                      <option value="">Select responder</option>
                      {responders
                        .filter((user) => !team.members.some((member) => member._id === user._id))
                        .map((user) => (
                          <option key={user._id} value={user._id}>{user.name}</option>
                        ))}
                    </select>
                    <button className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-cyan-400" type="submit">
                      Add member
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

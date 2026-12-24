import { useEffect, useState } from "react";
import { apiRequest } from "../../lib/api.js";

const initialForm = { name: "", email: "", password: "" };

export default function UsersSection({ role }) {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  async function loadUsers() {
    setError("");
    try {
      const response = await apiRequest("/users");
      setUsers(response.data.users);
    } catch (requestError) {
      setError(requestError.message || "Unable to load users");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (role === "admin") loadUsers();
  }, [role]);

  async function createResponder(event) {
    event.preventDefault();
    setError("");
    try {
      await apiRequest("/users", { method: "POST", body: form });
      setForm(initialForm);
      await loadUsers();
    } catch (requestError) {
      setError(requestError.message || "Unable to create responder");
    }
  }

  async function changeStatus(user) {
    setError("");
    try {
      await apiRequest(`/users/${user._id}/status`, {
        method: "PATCH",
        body: { isActive: !user.isActive }
      });
      await loadUsers();
    } catch (requestError) {
      setError(requestError.message || "Unable to update user status");
    }
  }

  if (role !== "admin") return null;

  return (
    <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">Administration</p>
        <h2 className="mt-2 text-2xl font-bold text-white">Users</h2>
      </div>
      {error && <p className="mt-4 text-sm text-rose-300" role="alert">{error}</p>}
      <form className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={createResponder}>
        <input
          aria-label="Responder name"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          maxLength={100}
          minLength={1}
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          placeholder="Name"
          required
          value={form.name}
        />
        <input
          aria-label="Responder email"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          placeholder="Email"
          required
          type="email"
          value={form.email}
        />
        <input
          aria-label="Temporary password"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          minLength={12}
          onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          placeholder="Temporary password (12+ chars)"
          required
          type="password"
          value={form.password}
        />
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400" type="submit">
          Create responder
        </button>
      </form>

      {isLoading ? (
        <p className="mt-5 text-sm text-slate-400" role="status">Loading users...</p>
      ) : users.length === 0 ? (
        <p className="mt-5 text-sm text-slate-400">No users found.</p>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <thead className="bg-slate-950 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {users.map((user) => (
                <tr key={user._id}>
                  <td className="px-4 py-3 text-slate-200">{user.name}</td>
                  <td className="px-4 py-3 text-slate-400">{user.email}</td>
                  <td className="px-4 py-3 capitalize text-slate-300">{user.role}</td>
                  <td className="px-4 py-3 text-slate-300">{user.isActive ? "Active" : "Inactive"}</td>
                  <td className="px-4 py-3">
                    {user.role === "responder" && (
                      <button
                        className="text-cyan-300 hover:text-cyan-200"
                        onClick={() => changeStatus(user)}
                        type="button"
                      >
                        {user.isActive ? "Deactivate" : "Activate"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

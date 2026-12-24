import { useEffect, useState } from "react";
import Alert from "../../components/feedback/Alert.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/FormControls.jsx";
import { SectionCard, SectionHeader } from "../../components/ui/SectionCard.jsx";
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
    <SectionCard>
      <SectionHeader eyebrow="Administration" title="Users" />
      {error && <Alert className="mt-4">{error}</Alert>}
      <form className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={createResponder}>
        <Input
          aria-label="Responder name"
          maxLength={100}
          minLength={1}
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          placeholder="Name"
          required
          surface="dark"
          value={form.name}
        />
        <Input
          aria-label="Responder email"
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          placeholder="Email"
          required
          surface="dark"
          type="email"
          value={form.email}
        />
        <Input
          aria-label="Temporary password"
          minLength={12}
          onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          placeholder="Temporary password (12+ chars)"
          required
          surface="dark"
          type="password"
          value={form.password}
        />
        <Button type="submit" variant="primary">
          Create responder
        </Button>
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
                <tr className="transition hover:bg-slate-800/40" key={user._id}>
                  <td className="px-4 py-3 text-slate-200">{user.name}</td>
                  <td className="px-4 py-3 text-slate-400">{user.email}</td>
                  <td className="px-4 py-3 capitalize text-slate-300">{user.role}</td>
                  <td className="px-4 py-3">
                    <Badge tone={user.isActive ? "emerald" : "amber"}>
                      {user.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {user.role === "responder" && (
                      <Button
                        onClick={() => changeStatus(user)}
                        size="sm"
                        variant={user.isActive ? "danger" : "outline-cyan"}
                      >
                        {user.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

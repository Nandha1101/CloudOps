import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import Alert from "../../components/feedback/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/FormControls.jsx";
import { useAuth } from "./AuthContext.jsx";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await login({ email, password });
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Unable to sign in");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl shadow-slate-950/50">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">
          CloudOps
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">Sign in</h1>
        <p className="mt-2 text-slate-400">Access your incident workspace.</p>
        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium text-slate-200">
            Email
            <Input
              autoComplete="username"
              className="mt-2"
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              size="lg"
              surface="dark"
              type="email"
              value={email}
            />
          </label>
          <label className="block text-sm font-medium text-slate-200">
            Password
            <Input
              autoComplete="current-password"
              className="mt-2"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              required
              size="lg"
              surface="dark"
              type="password"
              value={password}
            />
          </label>
          {error && <Alert>{error}</Alert>}
          <Button
            className="w-full"
            disabled={isSubmitting}
            size="lg"
            type="submit"
            variant="primary"
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </section>
    </main>
  );
}

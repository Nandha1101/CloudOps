export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
      <section className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-10 shadow-2xl shadow-slate-950/50">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">
          Incident Management
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          CloudOps is ready.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
          Your incident management workspace is running. The CloudOps MVP
          foundation is in place and ready for the next features.
        </p>
        <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-300">
          <span className="size-2 rounded-full bg-emerald-400" aria-hidden="true" />
          Frontend running
        </div>
      </section>
    </main>
  );
}

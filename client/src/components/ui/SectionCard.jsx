export function SectionCard({ className = "", children, ...props }) {
  return (
    <section
      className={`mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-6 ${className}`.trim()}
      {...props}
    >
      {children}
    </section>
  );
}

export function SectionHeader({ eyebrow, title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">
            {eyebrow}
          </p>
        )}
        <h2 className="mt-2 text-2xl font-bold text-white">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

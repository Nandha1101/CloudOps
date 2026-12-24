const toneClasses = {
  neutral: "bg-slate-700 text-slate-200",
  muted: "bg-slate-700 text-slate-400",
  cyan: "bg-cyan-500/15 text-cyan-300",
  sky: "bg-sky-500/15 text-sky-300",
  amber: "bg-amber-500/15 text-amber-300",
  rose: "bg-rose-500/15 text-rose-300",
  emerald: "bg-emerald-500/15 text-emerald-300",
  violet: "bg-violet-500/15 text-violet-300"
};

export default function Badge({
  tone = "neutral",
  className = "",
  children,
  ...props
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${toneClasses[tone]} ${className}`.trim()}
      {...props}
    >
      {children}
    </span>
  );
}

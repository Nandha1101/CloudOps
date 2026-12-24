const variantClasses = {
  primary:
    "bg-cyan-500 font-semibold text-slate-950 hover:bg-cyan-400",
  secondary:
    "border border-slate-700 bg-transparent text-slate-200 hover:border-cyan-400 hover:text-cyan-300",
  "outline-cyan":
    "border border-cyan-500/40 bg-transparent text-cyan-300 hover:border-cyan-400 hover:text-cyan-200",
  danger:
    "border border-rose-500/40 bg-transparent text-rose-300 hover:border-rose-400 hover:text-rose-200",
  ghost:
    "bg-transparent text-cyan-300 hover:text-cyan-200"
};

const sizeClasses = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-sm",
  lg: "px-4 py-2.5 text-sm"
};

export default function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className = "",
  children,
  ...props
}) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-lg font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50 disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`.trim()}
      type={type}
      {...props}
    >
      {children}
    </button>
  );
}

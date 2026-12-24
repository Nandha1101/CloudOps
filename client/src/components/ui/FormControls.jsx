const baseFieldClasses =
  "w-full rounded-lg border border-slate-700 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-50";

const surfaceClasses = {
  dark: "bg-slate-950",
  card: "bg-slate-900"
};

const sizeClasses = {
  sm: "px-2.5 py-1.5 text-sm",
  md: "px-3 py-2 text-sm",
  lg: "px-3 py-2.5 text-sm"
};

export function Input({
  surface = "dark",
  size = "md",
  className = "",
  ...props
}) {
  return (
    <input
      className={`${baseFieldClasses} ${surfaceClasses[surface]} ${sizeClasses[size]} ${className}`.trim()}
      {...props}
    />
  );
}

export function Textarea({
  surface = "card",
  size = "md",
  className = "",
  ...props
}) {
  return (
    <textarea
      className={`${baseFieldClasses} ${surfaceClasses[surface]} ${sizeClasses[size]} ${className}`.trim()}
      {...props}
    />
  );
}

export function Select({
  surface = "dark",
  size = "md",
  className = "",
  children,
  ...props
}) {
  return (
    <select
      className={`${baseFieldClasses} ${surfaceClasses[surface]} ${sizeClasses[size]} ${className}`.trim()}
      {...props}
    >
      {children}
    </select>
  );
}

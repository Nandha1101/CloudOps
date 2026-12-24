const variantClasses = {
  error: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  info: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
};

export default function Alert({
  variant = "error",
  role,
  className = "",
  children
}) {
  return (
    <p
      className={`rounded-lg border px-3 py-2 text-sm ${variantClasses[variant]} ${className}`.trim()}
      role={role ?? (variant === "error" ? "alert" : "status")}
    >
      {children}
    </p>
  );
}

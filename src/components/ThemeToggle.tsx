"use client";

/** Toggles data-theme on <html> and remembers the choice. Labels swap via CSS, so no state is needed. */
export default function ThemeToggle({
  toDark,
  toLight,
  label,
}: {
  toDark: string;
  toLight: string;
  label: string;
}) {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // storage blocked (private mode) – the toggle still works for this visit
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="flex items-center gap-2 border-2 border-line px-2.5 py-1 font-mono text-sm text-fg hover:border-accent"
    >
      {/* pixel sun / moon */}
      <span aria-hidden className="size-3 bg-accent dark:hidden" />
      <span aria-hidden className="hidden size-3 border-2 border-link dark:inline-block" />
      <span className="dark:hidden">{toDark}</span>
      <span className="hidden dark:inline">{toLight}</span>
    </button>
  );
}

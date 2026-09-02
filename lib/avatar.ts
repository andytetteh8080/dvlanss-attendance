const palette = [
  "#16a34a",
  "#0f172a",
  "#475569",
  "#15803d",
  "#1e293b",
  "#64748b",
  "#166534",
  "#1e1b4b",
  "#94a3b8",
  "#052e16",
  "#020617",
  "#334155",
  "#10b981",
  "#080c14",
  "#064e3b",
  "#059669",
  "#172554",
  "#065f46",
  "#047857",
  "#022c22",
  "#123524",
  "#3b82f6",
  "#f59e0b",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#6366f1",
  "#0f766e",
  "#1e3a8a",
  "#581c87",
  "#022c22",
  "#111827",
  "#374151",
  "#134e4a",
  "#1e293b",
];

export function avatarColor(seed: string | number) {
  if (typeof seed === "number") {
    return palette[Math.abs(seed) % palette.length];
  }
  const s = seed.toString().toLowerCase();
  const hash = s.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return palette[hash % palette.length];
}

export function getInitials(name: string): string {
  if (!name) return "??";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  const first = parts[0][0] || "";
  const last = parts[parts.length - 1][0] || "";
  return (first + last).toUpperCase();
}

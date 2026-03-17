const palette = ["#16a34a", "#475569", "#145B2A", "#0f172a", "#2A5C2A"];

export function avatarColor(seed: string | number) {
  if (typeof seed === "number") {
    return palette[Math.abs(seed) % palette.length];
  }
  const hash = seed.toString().split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return palette[hash % palette.length];
}

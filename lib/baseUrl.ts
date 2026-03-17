export function getBaseUrl(): string {
  if (typeof window !== "undefined") {
    try {
      const override = localStorage.getItem("network_base_url");
      if (override && /^https?:\/\//i.test(override)) {
        return override.replace(/\/+$/, "");
      }
    } catch {
      // ignore storage failures
    }

    // Prefer explicit public base URL if provided at build time
    const envClient =
      process.env.NEXT_PUBLIC_BASE_URL ||
      process.env.NEXT_PUBLIC_NETWORK_BASE_URL;
    if (envClient && /^https?:\/\//i.test(envClient)) {
      return envClient.replace(/\/+$/, "");
    }

    return window.location.origin.replace(/\/+$/, "");
  }
  const env =
    process.env.NEXT_PUBLIC_NETWORK_BASE_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    "http://localhost:3000";
  return env.replace(/\/+$/, "");
}

import { headers } from "next/headers";
import CheckinClient from "./CheckinClient";

function pickClientIp(h: Headers): string | undefined {
  const candidates = [
    h.get("x-forwarded-for"),
    h.get("x-real-ip"),
    h.get("cf-connecting-ip"),
    h.get("true-client-ip"),
  ].filter(Boolean) as string[];

  for (const raw of candidates) {
    // x-forwarded-for can be a comma-separated list; take the first.
    const first = raw.split(",")[0]?.trim();
    if (!first) continue;

    // Strip IPv6 brackets and port if present.
    const noBrackets = first.replace(/^\[/, "").replace(/\]$/, "");
    const noPort = noBrackets.includes(":") && noBrackets.includes(".")
      ? noBrackets.replace(/:\d+$/, "")
      : noBrackets;

    if (noPort && noPort.toLowerCase() !== "unknown") return noPort;
  }
  return undefined;
}

export default async function CheckinPage({
  params,
}: {
  params: Promise<{ qrId: string }>;
}) {
  const { qrId } = await params;
  const h = await headers();

  const ipAddress = pickClientIp(h);
  const userAgent = h.get("user-agent") ?? undefined;

  return <CheckinClient qrToken={qrId} ipAddress={ipAddress} userAgent={userAgent} />;
}
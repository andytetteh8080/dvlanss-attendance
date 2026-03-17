import { NextResponse } from "next/server";

// ─── Config ───────────────────────────────────────────────────────────────────

export const config = {
  matcher: ["/((?!.+\\.[\\w]+$|_next).*)", "/", "/(api|trpc)(.*)"],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

// ─── Middleware ───────────────────────────────────────────────────────────────

function noAuthMiddleware(): NextResponse {
  return NextResponse.next();
}

export default noAuthMiddleware;

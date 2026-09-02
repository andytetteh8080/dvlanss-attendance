import { NextResponse } from "next/server";
import db from "@/lib/db";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { logAudit } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const adminId = cookieStore.get("admin_session")?.value;

    if (!adminId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { password } = await req.json();

    if (!password || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long" },
        { status: 400 },
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await db.execute("UPDATE Admin SET password_hash = ? WHERE id = ?", [
      passwordHash,
      adminId,
    ]);

    await logAudit({
      action: "Admin Password Changed",
      actor: "Admin",
      type: "Auth",
      level: "Critical",
      req,
    });

    return NextResponse.json({
      ok: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    console.error("[change-password]", error);
    return NextResponse.json(
      { error: "Failed to update password" },
      { status: 500 },
    );
  }
}

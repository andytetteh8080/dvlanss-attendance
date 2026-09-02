import { NextResponse } from "next/server";
import db from "@/lib/db";
import { logAudit } from "@/lib/audit";

export async function DELETE(request: Request) {
  try {

    await db.query(`DELETE FROM AttendanceLog`);
    await db.query(`DELETE FROM Employee`);

    await logAudit({
      action: `Manual Override: Cleared all non-admin employees`,
      actor: "Admin",
      target: "All Employees",
      type: "Data",
      level: "Critical",
      device: request.headers.get("user-agent") || "—",
    });

    return NextResponse.json({ message: "All employees cleared" });
  } catch (error) {
    console.error("Database error [DELETE /api/employees/clear-all]:", error);
    return NextResponse.json(
      { error: "Failed to clear employees" },
      { status: 500 },
    );
  }
}

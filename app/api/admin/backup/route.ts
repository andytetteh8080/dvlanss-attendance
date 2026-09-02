import { NextResponse } from "next/server";
import db from "@/lib/db";
import { logAudit } from "@/lib/audit";

export async function GET(req: Request) {
    try {

        const [employees]     = await db.query("SELECT * FROM Employee");
        const [departments]   = await db.query("SELECT * FROM Department");
        const [attendance]    = await db.query(`
            SELECT a.*, e.name as employeeName
            FROM AttendanceLog a
            LEFT JOIN Employee e ON a.staffId = e.staffId
        `);
        const [settings]      = await db.query("SELECT * FROM Setting");

        const backupData = {
            version: "1.2",
            timestamp: new Date().toISOString(),
            data: {
                employees,
                departments,
                attendance,
                settings,
            }
        };

        await logAudit({
            action: "System Backup Generated",
            actor: "Admin",
            type: "Data",
            level: "Info",
            device: req.headers.get("user-agent") || "—"
        });

        return NextResponse.json(backupData);
    } catch (error: unknown) {
        console.error("Backup error:", error);
        const message = error instanceof Error ? error.message : "Unknown error";
        return NextResponse.json({ error: "Failed to generate system backup", details: message }, { status: 500 });
    }
}

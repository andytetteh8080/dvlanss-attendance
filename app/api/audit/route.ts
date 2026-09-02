import { NextResponse } from "next/server";
import db from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import { RowDataPacket } from "mysql2";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const limitParam = searchParams.get("limit");
        const limit = limitParam ? parseInt(limitParam) : 50;

        const [rows] = await db.query<RowDataPacket[]>(
            "SELECT * FROM AuditLog ORDER BY timestamp DESC LIMIT ?",
            [limit]
        );

        const mappedRows = rows.map((r) => ({
            id: r.id,
            timestamp: r.timestamp,
            actor: r.actor,
            action: r.action,
            target: r.target,
            type: r.type,
            level: r.level,
            status: r.status,
            device: r.device,
            detail: r.details,
        }));

        return NextResponse.json(mappedRows);
    } catch (error) {
        console.error("Error fetching audit logs:", error);
        return NextResponse.json({ error: "Failed to fetch audit logs" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { timestamp, actor, action, type, level, status, detail, target } = body;

        const device = req.headers.get("user-agent") ?? "—";

        const id = uuidv4();
        const sqlTimestamp = timestamp ? new Date(timestamp) : new Date();

        await db.execute(
            `INSERT INTO AuditLog (id, timestamp, actor, action, target, type, level, status, device, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                sqlTimestamp,
                actor || "System",
                action || "System Action",
                target || null,
                type || "Data",
                level || "Info",
                status || "Success",
                device,
                detail || "",
            ]
        );

        const log = { id, timestamp: sqlTimestamp.toISOString(), actor, action, type, level, status, device, detail };
        return NextResponse.json(log, { status: 201 });
    } catch (error) {
        console.error("Error creating audit log:", error);
        return NextResponse.json({ error: "Failed to create audit log" }, { status: 500 });
    }
}
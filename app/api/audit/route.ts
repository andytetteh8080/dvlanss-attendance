import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const limitParams = searchParams.get('limit');
        const limit = limitParams ? parseInt(limitParams) : 50;

        const [rows] = await db.query(
            'SELECT * FROM AuditLog ORDER BY timestamp DESC LIMIT ?',
            [limit]
        );

        return NextResponse.json(rows);
    } catch (error) {
        console.error("Error fetching audit logs:", error);
        return NextResponse.json({ error: "Failed to fetch audit logs" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { timestamp, actor, action, type, level, ipAddress, status, detail } = body;

        const id = uuidv4();
        await db.execute(
            `INSERT INTO AuditLog (id, timestamp, actor, action, type, level, ipAddress, status, detail)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, timestamp, actor, action, type, level, ipAddress, status, detail]
        );

        const log = { id, timestamp: timestamp.toString(), actor, action, type, level, ipAddress, status, detail };
        return NextResponse.json(log, { status: 201 });
    } catch (error) {
        console.error("Error creating audit log:", error);
        return NextResponse.json({ error: "Failed to create audit log" }, { status: 500 });
    }
}

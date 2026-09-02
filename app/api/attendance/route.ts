import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { v4 as uuidv4 } from "uuid";
import { logAudit } from "@/lib/audit";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const date = searchParams.get("date");
        const limit = searchParams.get("limit");
        
        let query = `
            SELECT a.*, 
                   e.name, 
                   e.staffId, 
                   e.gender,
                   e.departmentName as department,
                   e.stationName as station,
                   e.avatar
            FROM AttendanceLog a
            LEFT JOIN Employee e ON a.staffId = e.staffId
        `;
        const params: (string | number)[] = [];
        
        if (date) {
            query += " WHERE a.date = ?";
            params.push(date);
        }
        
        query += " ORDER BY a.date DESC, a.checkIn DESC";
        
        if (limit && !isNaN(parseInt(limit))) {
            query += " LIMIT ?";
            params.push(parseInt(limit));
        }
        
        const [rows] = await db.query<RowDataPacket[]>(query, params);
        return NextResponse.json(rows);
    } catch (error) {
        console.error("Error fetching attendance logs:", error);
        return NextResponse.json({ error: "Failed to fetch attendance logs" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { staffId, date, checkIn, status, ipAddress, device } = body;

        if (!staffId || !date || !checkIn || !status) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const id = uuidv4();
        await db.execute<ResultSetHeader>(
            `INSERT INTO AttendanceLog (id, staffId, date, checkIn, status, ipAddress, device)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [id, staffId, date, checkIn, status, ipAddress || null, device || null]
        );

        const newLog = { id, staffId, date, checkIn, status, ipAddress, device };
        return NextResponse.json(newLog, { status: 201 });
    } catch (error) {
        console.error("Error creating attendance log:", error);
        return NextResponse.json({ error: "Failed to create attendance log" }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    try {
        const { id, employeeName, staffId, date } = await req.json();

        if (!id) {
            return NextResponse.json({ error: "Missing log ID" }, { status: 400 });
        }

        await db.execute("DELETE FROM AttendanceLog WHERE id = ?", [id]);

        await logAudit({
            action: "Delete Attendance Record",
            actor: "Admin",
            target: staffId || "Unknown",
            type: "Attendance",
            level: "Warning",
            status: "Success",
            detail: `Deleted attendance record for ${employeeName || "Unknown"} (ID: ${staffId || "—"}) on ${date || "—"}`,
            req
        });

        return NextResponse.json({ message: "Record deleted successfully" });
    } catch (error) {
        console.error("Error deleting attendance log:", error);
        return NextResponse.json({ error: "Failed to delete attendance log" }, { status: 500 });
    }
}

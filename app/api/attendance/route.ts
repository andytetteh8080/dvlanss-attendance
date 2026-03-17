import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function GET() {
    try {
        const [rows] = await db.query(`
            SELECT a.*, e.name as employeeName, e.staffId as employeeStaffId, e.gender as gender 
            FROM AttendanceLog a
            LEFT JOIN Employee e ON a.employeeId = e.id
            ORDER BY a.date DESC
        `);
        return NextResponse.json(rows);
    } catch (error) {
        console.error("Error fetching attendance logs:", error);
        return NextResponse.json({ error: "Failed to fetch attendance logs" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { employeeId, date, checkIn, status, ipAddress, device } = body;

        const id = uuidv4();
        await db.execute(
            `INSERT INTO AttendanceLog (id, employeeId, date, checkIn, status, ipAddress, device)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [id, employeeId, date, checkIn, status, ipAddress, device]
        );

        const newLog = { id, employeeId, date, checkIn, status, ipAddress, device };
        return NextResponse.json(newLog, { status: 201 });
    } catch (error) {
        console.error("Error creating attendance log:", error);
        return NextResponse.json({ error: "Failed to create attendance log" }, { status: 500 });
    }
}

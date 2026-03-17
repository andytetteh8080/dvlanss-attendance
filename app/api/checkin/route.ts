import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { qrToken, ipAddress, device } = body;

        // Find Employee by qrToken
        const [empRows] = await db.query('SELECT * FROM Employee WHERE qrToken = ?', [qrToken]);
        const employees = empRows as { id: string; name: string; staffId: string }[];

        if (employees.length === 0) {
            return NextResponse.json({ status: "error", code: "INVALID", message: "Invalid QR Code" }, { status: 400 });
        }

        const employee = employees[0];

        // Get today's date formatted (simulate Convex logic here, e.g. YYYY-MM-DD)
        const d = new Date();
        const dateStr = d.toISOString().split('T')[0];

        // Check if already checked in today
        const [logRows] = await db.query(
            'SELECT * FROM AttendanceLog WHERE employeeId = ? AND date = ?',
            [employee.id, dateStr]
        );
        const existingLogs = logRows as { id: string; date: string; checkIn: string; status: "Present" | "Late" }[];

        if (existingLogs.length > 0) {
            const log = existingLogs[0];
            return NextResponse.json({
                status: "already_checked_in",
                logId: log.id,
                employeeName: employee.name,
                staffId: employee.staffId,
                date: log.date,
                checkIn: log.checkIn,
                attendanceStatus: log.status
            });
        }

        // Create new check-in
        const checkInTime = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        // Simple logic for Late vs Present (e.g. after 9:00 AM)
        const isLate = d.getHours() >= 9;
        const attendanceStatus = isLate ? "Late" : "Present";

        const logId = uuidv4();
        await db.execute(
            `INSERT INTO AttendanceLog (id, employeeId, date, checkIn, status, ipAddress, device)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [logId, employee.id, dateStr, checkInTime, attendanceStatus, ipAddress || 'Unknown', device || 'Unknown']
        );

        return NextResponse.json({
            status: "checked_in",
            logId,
            employeeName: employee.name,
            staffId: employee.staffId,
            date: dateStr,
            checkIn: checkInTime,
            attendanceStatus
        }, { status: 201 });

    } catch (error) {
        console.error("Error registering scan:", error);
        return NextResponse.json({ status: "error", code: "INTERNAL", message: "Server Error" }, { status: 500 });
    }
}

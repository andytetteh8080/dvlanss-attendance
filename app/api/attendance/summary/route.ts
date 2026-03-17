import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
    try {
        const d = new Date();
        const todayStr = d.toISOString().split('T')[0];

        // Get Total Employees
        const [empRows] = await db.query('SELECT COUNT(*) as total FROM Employee');
        const totalEmployees = (empRows as {total: number}[])[0].total || 0;

        // Get Today's Logs
        const [logRows] = await db.query('SELECT status FROM AttendanceLog WHERE date = ?', [todayStr]);
        const logs = logRows as {status: string}[];

        let present = 0;
        let late = 0;

        logs.forEach(log => {
            if (log.status === "Present") present++;
            if (log.status === "Late") late++;
        });

        const absent = totalEmployees - (present + late);
        const attendanceRate = totalEmployees > 0
            ? Math.round(((present + late) / totalEmployees) * 100)
            : 0;

        return NextResponse.json({
            totalEmployees,
            present,
            late,
            absent,
            attendanceRate
        });

    } catch (error) {
        console.error("Error fetching summary:", error);
        return NextResponse.json({ error: "Failed to fetch summary" }, { status: 500 });
    }
}

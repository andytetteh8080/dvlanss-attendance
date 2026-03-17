import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');

        if (!startDate || !endDate) {
            return NextResponse.json({ error: "Missing date range" }, { status: 400 });
        }

        const [rows] = await db.query(`
      SELECT e.id, e.staffId, e.name, e.departmentName as department
      FROM Employee e
      WHERE NOT EXISTS (
        SELECT 1 FROM AttendanceLog a 
        WHERE a.employeeId = e.id 
        AND a.date >= ? AND a.date <= ?
      )
    `, [startDate, endDate]);

        // Map to a single "date" to match the frontend expected structure
        // This assumes they want to see "who was absent in the WHOLE period"
        const results = (rows as {staffId: string, name: string, department: string}[]).map(r => ({
            date: `${startDate} to ${endDate}`,
            staffId: r.staffId,
            name: r.name,
            department: r.department
        }));

        return NextResponse.json(results);
    } catch (error) {
        console.error("Error fetching absence report:", error);
        return NextResponse.json({ error: "Failed to fetch absence report" }, { status: 500 });
    }
}

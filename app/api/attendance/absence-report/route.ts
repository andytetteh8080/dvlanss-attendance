import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket } from "mysql2";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');

        if (!startDate || !endDate) {
            return NextResponse.json({ error: "Missing date range" }, { status: 400 });
        }

        const [rows] = await db.query<RowDataPacket[]>(`
      SELECT e.staffId, e.name, e.departmentName as department, e.stationName as station
      FROM Employee e
      WHERE NOT EXISTS (
        SELECT 1 FROM AttendanceLog a 
        WHERE a.staffId = e.staffId 
        AND a.date >= ? AND a.date <= ?
      )
    `, [startDate, endDate]);

        const results = rows.map(r => ({
            date: `${startDate} to ${endDate}`,
            staffId: r.staffId,
            name: r.name,
            department: r.department,
            station: r.station
        }));

        return NextResponse.json(results);
    } catch (error) {
        console.error("Error fetching absence report:", error);
        return NextResponse.json({ error: "Failed to fetch absence report" }, { status: 500 });
    }
}

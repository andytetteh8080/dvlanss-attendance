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
      SELECT 
        a.date, a.checkIn, a.status,
        e.staffId, e.name, e.departmentName as department, e.stationName as station
      FROM AttendanceLog a
      JOIN Employee e ON a.staffId = e.staffId
      WHERE a.date >= ? AND a.date <= ? AND a.status = 'Late'
      ORDER BY a.date DESC, a.checkIn DESC
    `, [startDate, endDate]);

        return NextResponse.json(rows);
    } catch (error) {
        console.error("Error fetching late arrivals:", error);
        return NextResponse.json({ error: "Failed to fetch late arrivals" }, { status: 500 });
    }
}

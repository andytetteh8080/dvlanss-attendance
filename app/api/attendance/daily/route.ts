import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket } from "mysql2";

export async function GET() {
  try {
    const d = new Date();
    const todayStr = d.toISOString().split('T')[0];

    const [rows] = await db.query<RowDataPacket[]>(`
      SELECT 
        a.date, a.checkIn, a.checkOut, a.status, a.ipAddress, a.device,
        e.staffId, e.name, e.departmentName as department, e.stationName as station, e.avatar
      FROM AttendanceLog a
      JOIN Employee e ON a.staffId = e.staffId
      WHERE a.date = ?
      ORDER BY a.checkIn DESC
    `, [todayStr]);

    return NextResponse.json(rows);
  } catch (error) {
    console.error("Error fetching daily rows:", error);
    return NextResponse.json({ error: "Failed to fetch daily attendance rows" }, { status: 500 });
  }
}

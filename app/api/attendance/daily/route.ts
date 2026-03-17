import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const d = new Date();
    const todayStr = d.toISOString().split('T')[0];

    // Get Today's detailed rows including employee info
    const [rows] = await db.query(`
      SELECT 
        a.date, a.checkIn, a.status, a.ipAddress, a.device,
        e.staffId, e.name, e.departmentName as department, e.avatar
      FROM AttendanceLog a
      JOIN Employee e ON a.employeeId = e.id
      WHERE a.date = ?
      ORDER BY a.checkIn DESC
    `, [todayStr]);

    return NextResponse.json(rows);
  } catch (error) {
    console.error("Error fetching daily rows:", error);
    return NextResponse.json({ error: "Failed to fetch daily rows" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    // 1. Determine Monday of the current week
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 is Sunday
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    const monday = new Date(today);
    monday.setDate(today.getDate() + mondayOffset);

    // 2. Build array of strings for Mon-Fri
    const weekDays = Array.from({ length: 5 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d.toISOString().slice(0, 10);
    });

    const startDate = weekDays[0];
    const endDate = weekDays[4];

    // 3. Query DB
    const [rows] = await db.query(`
      SELECT date, COUNT(*) as attended
      FROM AttendanceLog
      WHERE date >= ? AND date <= ? AND (status = 'Present' OR status = 'Late')
      GROUP BY date
    `, [startDate, endDate]);

    const results = rows as {date: string, attended: number}[];

    // We also need total employees to calculate percentage
    const [empRows] = await db.query('SELECT COUNT(*) as total FROM Employee');
    const totalEmployees = (empRows as {total: number}[])[0].total || 0;

    // 4. Map DB results to the required WeeklyPoint shape
    const dataMap = new Map<string, number>(results.map(r => [r.date, r.attended]));

    const trend = weekDays.map(dateStr => {
      const attended = dataMap.get(dateStr) || 0;
      const percentage = totalEmployees > 0 ? (attended / totalEmployees) * 100 : 0;
      return {
        date: dateStr,
        attended,
        total: totalEmployees,
        percentage
      };
    });

    return NextResponse.json(trend);

  } catch (error) {
    console.error("Error fetching weekly trend:", error);
    return NextResponse.json({ error: "Failed to fetch weekly trend" }, { status: 500 });
  }
}

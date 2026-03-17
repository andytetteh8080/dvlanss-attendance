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

    // 1. Get totals
    const [attRows] = await db.query(
      `SELECT status, COUNT(*) as count 
             FROM AttendanceLog 
             WHERE date >= ? AND date <= ?
             GROUP BY status`,
      [startDate, endDate]
    );

    let present = 0;
    let late = 0;
    (attRows as {status: string, count: number}[]).forEach(row => {
      if (row.status === "Present") present += row.count;
      if (row.status === "Late") late += row.count;
    });

    // 2. Get Employee base count
    const [empRows] = await db.query('SELECT COUNT(*) as total FROM Employee');
    const totalEmployees = (empRows as { total: number }[])?.[0]?.total || 0;

    // Calculate days in range assuming valid dates
    const msPerDay = 1000 * 60 * 60 * 24;
    const start = new Date(startDate + "T00:00:00Z");
    const end = new Date(endDate + "T00:00:00Z");
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
    }

    const days = Math.max(1, Math.floor((end.getTime() - start.getTime()) / msPerDay) + 1);

    // Previous period for trend calculation
    const prevEnd = new Date(start.getTime() - msPerDay);
    const prevStart = new Date(prevEnd.getTime() - (days - 1) * msPerDay);
    
    let prevStartDate = "";
    let prevEndDate = "";
    try {
      prevStartDate = prevStart.toISOString().slice(0, 10);
      prevEndDate = prevEnd.toISOString().slice(0, 10);
    } catch (e) {
      console.error("Error calculating previous period dates:", e);
      // Fallback if ISO conversion fails
      prevStartDate = startDate;
      prevEndDate = endDate;
    }

    const totalExpected = totalEmployees * days;
    const absent = Math.max(0, totalExpected - (present + late));

    // 3. Get Department Summary
    const [deptRows] = await db.query(`
      SELECT 
        e.departmentName,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? THEN 1 ELSE 0 END) as current_present,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? THEN 1 ELSE 0 END) as prev_present,
        COUNT(DISTINCT e.id) as totalInDept
      FROM Employee e
      LEFT JOIN AttendanceLog a ON e.id = a.employeeId
      GROUP BY e.departmentName
    `, [startDate, endDate, prevStartDate, prevEndDate]);

    const byDepartment = (deptRows as { departmentName: string; current_present: number; prev_present: number; totalInDept: number }[] || []).map((row) => {
      const currentPresent = Number(row.current_present || 0);
      const prevPresent = Number(row.prev_present || 0);
      const total = Number(row.totalInDept || 0);
      
      const expectedLogs = total * days;
      const currentRate = expectedLogs > 0 ? Math.round((currentPresent / expectedLogs) * 100) : 0;
      const prevRate = expectedLogs > 0 ? Math.round((prevPresent / expectedLogs) * 100) : 0;

      return {
        departmentName: row.departmentName,
        present: currentPresent,
        late: 0, 
        absent: Math.max(0, expectedLogs - currentPresent),
        total: total,
        attendanceRate: currentRate,
        trend: currentRate - prevRate
      }
    });

    // 4. Get Gender Summary
    const [genderRows] = await db.query(`
      SELECT 
        e.gender,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? THEN 1 ELSE 0 END) as current_present,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? THEN 1 ELSE 0 END) as prev_present,
        COUNT(DISTINCT e.id) as totalInGender
      FROM Employee e
      LEFT JOIN AttendanceLog a ON e.id = a.employeeId
      GROUP BY e.gender
    `, [startDate, endDate, prevStartDate, prevEndDate]);

    const byGender = (genderRows as { gender: string; current_present: number; prev_present: number; totalInGender: number }[] || []).map((row) => {
      const currentPresent = Number(row.current_present || 0);
      const prevPresent = Number(row.prev_present || 0);
      const total = Number(row.totalInGender || 0);
      
      const expectedLogs = total * days;
      const currentRate = expectedLogs > 0 ? Math.round((currentPresent / expectedLogs) * 100) : 0;
      const prevRate = expectedLogs > 0 ? Math.round((prevPresent / expectedLogs) * 100) : 0;

      return {
        gender: row.gender,
        present: currentPresent,
        late: 0, 
        absent: Math.max(0, expectedLogs - currentPresent),
        total: total,
        attendanceRate: currentRate,
        trend: currentRate - prevRate
      }
    });

    return NextResponse.json({
      present,
      late,
      absent,
      byDepartment,
      byGender
    });
  } catch (error) {
    console.error("Error fetching range summary:", error);
    return NextResponse.json({ error: "Failed to fetch range summary" }, { status: 500 });
  }
}

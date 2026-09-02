import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket } from "mysql2";
import { DVLA_DEPARTMENT } from "@/lib/dvlaDepartment";
import { DVLA_STATION } from "@/lib/dvlaStation";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    if (!startDate || !endDate) {
      return NextResponse.json({ error: "Missing date range" }, { status: 400 });
    }

    const [attRows] = await db.query<RowDataPacket[]>(
      `SELECT status, COUNT(*) as count 
             FROM AttendanceLog 
             WHERE date >= ? AND date <= ?
             GROUP BY status`,
      [startDate, endDate]
    );

    let present = 0;
    let late = 0;
    attRows.forEach((row: RowDataPacket) => {
      if (row.status === "Present") present += Number(row.count);
      if (row.status === "Late") late += Number(row.count);
    });

    const [empRows] = await db.query<RowDataPacket[]>('SELECT COUNT(*) as total FROM Employee');
    const totalEmployees = empRows[0]?.total || 0;

    const msPerDay = 1000 * 60 * 60 * 24;
    const start = new Date(startDate + "T00:00:00Z");
    const end = new Date(endDate + "T00:00:00Z");
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
    }

    const days = Math.max(1, Math.floor((end.getTime() - start.getTime()) / msPerDay) + 1);

    const prevEnd = new Date(start.getTime() - msPerDay);
    const prevStart = new Date(prevEnd.getTime() - (days - 1) * msPerDay);
    
    let prevStartDate = "";
    let prevEndDate = "";
    try {
      prevStartDate = prevStart.toISOString().slice(0, 10);
      prevEndDate = prevEnd.toISOString().slice(0, 10);
    } catch (e) {
      console.error("Error calculating previous period dates:", e);

      prevStartDate = startDate;
      prevEndDate = endDate;
    }

    const totalExpected = totalEmployees * days;
    const absent = Math.max(0, totalExpected - (present + late));

    const [deptRows] = await db.query<RowDataPacket[]>(`
      SELECT 
        e.departmentName,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? AND a.status = 'Present' THEN 1 ELSE 0 END) as current_present,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? AND a.status = 'Late' THEN 1 ELSE 0 END) as current_late,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? AND a.status IN ('Present', 'Late') THEN 1 ELSE 0 END) as prev_total_attended,
        COUNT(DISTINCT e.staffId) as totalInDept
      FROM Employee e
      LEFT JOIN AttendanceLog a ON e.staffId = a.staffId
      GROUP BY e.departmentName
    `, [startDate, endDate, startDate, endDate, prevStartDate, prevEndDate]);

    const byDepartment = deptRows.map((row: RowDataPacket) => {
      const currentPresent = Number(row.current_present || 0);
      const currentLate = Number(row.current_late || 0);
      const prevAttended = Number(row.prev_total_attended || 0);
      const total = Number(row.totalInDept || 0);
      
      const expectedLogs = total * days;
      const currentRate = expectedLogs > 0 ? Math.round(((currentPresent + currentLate) / expectedLogs) * 100) : 0;
      const prevRate = expectedLogs > 0 ? Math.round((prevAttended / expectedLogs) * 100) : 0;

      const deptInfo = DVLA_DEPARTMENT.find(d => d.name === row.departmentName);
      const deptCode = deptInfo?.code || row.departmentName;

      return {
        departmentName: row.departmentName,
        departmentCode: deptCode,
        present: currentPresent,
        late: currentLate, 
        absent: Math.max(0, expectedLogs - (currentPresent + currentLate)),
        total: total,
        attendanceRate: currentRate,
        trend: currentRate - prevRate
      }
    });

    const [stationRows] = await db.query<RowDataPacket[]>(`
      SELECT 
        e.stationName,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? AND a.status = 'Present' THEN 1 ELSE 0 END) as current_present,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? AND a.status = 'Late' THEN 1 ELSE 0 END) as current_late,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? AND a.status IN ('Present', 'Late') THEN 1 ELSE 0 END) as prev_total_attended,
        COUNT(DISTINCT e.staffId) as totalInStation
      FROM Employee e
      LEFT JOIN AttendanceLog a ON e.staffId = a.staffId
      GROUP BY e.stationName
    `, [startDate, endDate, startDate, endDate, prevStartDate, prevEndDate]);

    const byStation = stationRows.map((row: RowDataPacket) => {
      const currentPresent = Number(row.current_present || 0);
      const currentLate = Number(row.current_late || 0);
      const prevAttended = Number(row.prev_total_attended || 0);
      const total = Number(row.totalInStation || 0);
      
      const expectedLogs = total * days;
      const currentRate = expectedLogs > 0 ? Math.round(((currentPresent + currentLate) / expectedLogs) * 100) : 0;
      const prevRate = expectedLogs > 0 ? Math.round((prevAttended / expectedLogs) * 100) : 0;

      const stationInfo = DVLA_STATION.find(s => s.name === row.stationName);
      const stationCode = stationInfo?.code || row.stationName;

      return {
        stationName: row.stationName,
        stationCode: stationCode,
        present: currentPresent,
        late: currentLate, 
        absent: Math.max(0, expectedLogs - (currentPresent + currentLate)),
        total: total,
        attendanceRate: currentRate,
        trend: currentRate - prevRate
      }
    });

    const [genderRows] = await db.query<RowDataPacket[]>(`
      SELECT 
        e.gender,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? THEN 1 ELSE 0 END) as current_present,
        SUM(CASE WHEN a.date >= ? AND a.date <= ? THEN 1 ELSE 0 END) as prev_present,
        COUNT(DISTINCT e.staffId) as totalInGender
      FROM Employee e
      LEFT JOIN AttendanceLog a ON e.staffId = a.staffId
      GROUP BY e.gender
    `, [startDate, endDate, prevStartDate, prevEndDate]);

    const byGender = genderRows.map((row: RowDataPacket) => {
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

    const [dailyRows] = await db.query<RowDataPacket[]>(`
      SELECT 
        date,
        SUM(status = 'Present') as present,
        SUM(status = 'Late') as late,
        COUNT(*) as attended
      FROM AttendanceLog
      WHERE date >= ? AND date <= ?
      GROUP BY date
      ORDER BY date ASC
    `, [startDate, endDate]);

    const daily = dailyRows.map((r: RowDataPacket) => {
       const d = r.date instanceof Date ? r.date.toISOString().split('T')[0] : String(r.date).split(' ')[0];
       const p = Number(r.present || 0);
      const l = Number(r.late || 0);
      const attended = Number(r.attended || 0);
      const abs = Math.max(0, totalEmployees - attended);
      
      return {
        date: d,
        present: p,
        late: l,
        absent: abs,
        attendanceRate: totalEmployees > 0 ? Math.round((attended / totalEmployees) * 100) : 0
      };
    });

    const [peakRows] = await db.query<RowDataPacket[]>(`
      SELECT HOUR(checkIn) as hour, COUNT(*) as count
      FROM AttendanceLog
      WHERE date >= ? AND date <= ? AND status != 'Absent'
      GROUP BY HOUR(checkIn)
      ORDER BY hour ASC
    `, [startDate, endDate]);

    const peakHours = peakRows.map(r => ({
      hour: Number(r.hour),
      count: Number(r.count)
    }));

    return NextResponse.json({
      present,
      late,
      absent,
      byDepartment,
      byStation,
      byGender,
      daily,
      peakHours
    });
  } catch (error) {
    console.error("Error fetching range summary:", error);
    return NextResponse.json({ error: "Failed to fetch range summary" }, { status: 500 });
  }
}

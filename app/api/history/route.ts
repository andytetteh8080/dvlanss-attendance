import { NextResponse } from "next/server";
import db from "@/lib/db";
import type { RowDataPacket } from "mysql2/promise";

type EmployeeRow = RowDataPacket & {
    staffId: string;
    name: string;
    email: string;
    phone: string;
    gender: string;
    departmentName: string;
    stationName: string;
    avatar: string | null;
    qrToken: string;
    dateAdded: string;
};

type StatsRow = RowDataPacket & {
    totalDays: number | null;
    presentCount: number | null;
    lateCount: number | null;
    absentCount: number | null;
    earliestCheckIn: string | null;
    latestCheckIn: string | null;
    avgCheckInMinutes: number | null;
    avgCheckOutMinutes: number | null;
};

type MonthRow = RowDataPacket & {
    monthKey: string;
    month: string;
    count: number | null;
    total: number | null;
};

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const staffId = searchParams.get("staffId");

        if (!staffId) {
            return NextResponse.json({ error: "staffId is required" }, { status: 400 });
        }

        const [empRows] = await db.query(
            `SELECT
                e.staffId, e.name, e.email, e.phone, e.gender,
                e.departmentName, e.stationName, e.avatar,
                e.qrToken, e.dateAdded
             FROM Employee e
             LEFT JOIN Department d ON e.departmentName = d.name
             WHERE e.staffId = ?`,
            [staffId]
        );

        const employees = empRows as EmployeeRow[];

        if (employees.length === 0) {
            return NextResponse.json({ error: "Employee not found" }, { status: 404 });
        }

        const employee = employees[0];

        const [logRows] = await db.query(
            `SELECT
                id, staffId,
                DATE_FORMAT(date, '%Y-%m-%d') AS date,
                checkIn, checkOut, status, ipAddress, device
             FROM AttendanceLog
             WHERE staffId = ?
             ORDER BY date DESC`,
            [employee.staffId]
        );

        const [statsRows] = await db.query(
            `SELECT
                COUNT(*)                                            AS totalDays,
                SUM(status = 'Present')                            AS presentCount,
                SUM(status = 'Late')                               AS lateCount,
                SUM(status = 'Absent')                             AS absentCount,
                MIN(CASE WHEN status != 'Absent' THEN checkIn END) AS earliestCheckIn,
                MAX(CASE WHEN status != 'Absent' THEN checkIn END) AS latestCheckIn,
                AVG(
                    CASE WHEN status != 'Absent' AND checkIn IS NOT NULL
                    THEN TIME_TO_SEC(checkIn) / 60 END
                )                                                  AS avgCheckInMinutes,
                AVG(
                    CASE WHEN status != 'Absent' AND checkOut IS NOT NULL
                    THEN TIME_TO_SEC(checkOut) / 60 END
                )                                                  AS avgCheckOutMinutes
             FROM AttendanceLog
             WHERE staffId = ?`,
            [employee.staffId]
        );

        const s = (statsRows as StatsRow[])[0] ?? {
            totalDays: 0,
            presentCount: 0,
            lateCount: 0,
            absentCount: 0,
            earliestCheckIn: null,
            latestCheckIn: null,
            avgCheckInMinutes: null,
            avgCheckOutMinutes: null
        };
        const avgMin   = s.avgCheckInMinutes !== null && s.avgCheckInMinutes !== undefined ? Math.round(s.avgCheckInMinutes) : null;
        const avgCheckIn = avgMin
            ? `${String(Math.floor(avgMin / 60)).padStart(2, "0")}:${String(avgMin % 60).padStart(2, "0")}`
            : null;

        const avgOutMin = s.avgCheckOutMinutes !== null && s.avgCheckOutMinutes !== undefined ? Math.round(s.avgCheckOutMinutes) : null;
        const avgCheckOut = avgOutMin
            ? `${String(Math.floor(avgOutMin / 60)).padStart(2, "0")}:${String(avgOutMin % 60).padStart(2, "0")}`
            : null;

        const totalDays    = Number(s.totalDays)    || 0;
        const presentCount = Number(s.presentCount) || 0;
        const lateCount    = Number(s.lateCount)    || 0;
        const absentCount  = Number(s.absentCount)  || 0;

        const [monthRows] = await db.query(
            `SELECT
                DATE_FORMAT(date, '%Y-%m') AS monthKey,
                DATE_FORMAT(date, '%b') AS month,
                SUM(status != 'Absent') AS count,
                COUNT(*)                AS total
             FROM AttendanceLog
             WHERE staffId = ?
             GROUP BY DATE_FORMAT(date, '%Y-%m'), DATE_FORMAT(date, '%b')
             ORDER BY MIN(date) ASC`,
            [employee.staffId]
        );

        const dateAdded = employee.dateAdded ? new Date(employee.dateAdded) : null;
        const now       = new Date();

        const endDate = dateAdded
            ? new Date(new Date(dateAdded).setFullYear(dateAdded.getFullYear() + 1))
                .toISOString().split("T")[0]
            : null;

        const serviceMonths = dateAdded
            ? (now.getFullYear() - dateAdded.getFullYear()) * 12 +
              (now.getMonth() - dateAdded.getMonth())
            : 0;

        return NextResponse.json({
            employee: {
                ...employee,
                startDate: dateAdded ? dateAdded.toISOString().split("T")[0] : null,
                endDate,
                serviceMonths,
            },
            logs: logRows,
            stats: {
                totalDays,
                present:          presentCount,
                late:             lateCount,
                absent:           absentCount,
                attendanceRate:   totalDays > 0 ? Math.round(((presentCount + lateCount) / totalDays) * 100) : 0,
                punctualityRate:  (presentCount + lateCount) > 0 ? Math.round((presentCount / (presentCount + lateCount)) * 100) : 0,
                avgCheckIn,
                avgCheckInMinutes: avgMin,
                avgCheckOut,
                avgCheckOutMinutes: avgOutMin,
                earliestCheckIn:  s.earliestCheckIn ?? null,
                latestCheckIn:    s.latestCheckIn   ?? null,
                monthlyBreakdown: (monthRows as MonthRow[]).map(r => ({
                    monthKey: r.monthKey,
                    month: r.month,
                    count: Number(r.count) || 0,
                    total: Number(r.total) || 0
                })),
            },
        });

    } catch (error) {
        console.error("Error fetching history:", error);
        return NextResponse.json({ error: "Failed to fetch history" }, { status: 500 });
    }
}

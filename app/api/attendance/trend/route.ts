import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket } from "mysql2";

export async function GET() {
  try {

    const [settingRows] = await db.query<RowDataPacket[]>(
      "SELECT value FROM Setting WHERE `key` = 'org_working_days'",
    );

    let workingDays: string[] = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
    ];
    if (settingRows.length > 0) {
      try {
        const parsed = JSON.parse(settingRows[0].value);
        if (Array.isArray(parsed) && parsed.length > 0) {
          workingDays = parsed;
        }
      } catch (e) {
        console.error("Failed to parse org_working_days setting", e);
      }
    }

    const dayMap: Record<string, number> = {
      Sunday: 0,
      Monday: 1,
      Tuesday: 2,
      Wednesday: 3,
      Thursday: 4,
      Friday: 5,
      Saturday: 6,
    };
    const workingDayIndices = workingDays
      .map((d) => dayMap[d])
      .filter((idx) => idx !== undefined);

    const dates: string[] = [];
    const curr = new Date();

    while (dates.length < 5) {
      if (workingDayIndices.includes(curr.getDay())) {
        dates.unshift(curr.toISOString().slice(0, 10));
      }
      curr.setDate(curr.getDate() - 1);
    }

    const startDate = dates[0];
    const endDate = dates[4];

    const [rows] = await db.query<RowDataPacket[]>(
      `
      SELECT date, COUNT(*) as attended
      FROM AttendanceLog
      WHERE date >= ? AND date <= ? AND (status = 'Present' OR status = 'Late')
      GROUP BY date
    `,
      [startDate, endDate],
    );

    const [empRows] = await db.query<RowDataPacket[]>(
      "SELECT COUNT(*) as total FROM Employee",
    );
    const totalEmployees = empRows[0]?.total || 0;

    const dataMap = new Map<string, number>(
      rows.map((r) => {
        const d =
          r.date instanceof Date
            ? r.date.toISOString().split("T")[0]
            : String(r.date).split(" ")[0];
        return [d, Number(r.attended)];
      }),
    );

    const trend = dates.map((dateStr) => {
      const attended = dataMap.get(dateStr) || 0;
      const percentage =
        totalEmployees > 0 ? (attended / totalEmployees) * 100 : 0;
      return {
        date: dateStr,
        attended,
        total: totalEmployees,
        percentage,
      };
    });

    return NextResponse.json(trend);
  } catch (error) {
    console.error("Error fetching weekly trend:", error);
    return NextResponse.json(
      { error: "Failed to fetch weekly trend" },
      { status: 500 },
    );
  }
}

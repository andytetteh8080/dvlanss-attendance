import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { v4 as uuidv4 } from "uuid";
import { logAudit } from "@/lib/audit";

async function calculateStreak(
  staffId: string,
  holidays: { date: string; name?: string }[] = [],
  workingDays: string[] = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
  ],
): Promise<number> {
  try {
    const [allLogs] = await db.query<RowDataPacket[]>(
      'SELECT DISTINCT date FROM AttendanceLog WHERE staffId = ? AND status IN ("Present", "Late")',
      [staffId],
    );
    const datesSet = new Set(
      allLogs.map((r) => {
        if (r.date instanceof Date) {
          const d = r.date;
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        }
        return String(r.date).split("T")[0];
      }),
    );

    const current = new Date();
    let streak = 0;

    const DAY_NAMES = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    for (let i = 0; i < 1000; i++) {
      const dateStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
      const dayName = DAY_NAMES[current.getDay()];

      const isWorkingDay = workingDays.includes(dayName);
      const isHoliday =
        Array.isArray(holidays) && holidays.some((h) => h.date === dateStr);

      if (isWorkingDay && !isHoliday) {
        if (datesSet.has(dateStr)) {
          streak++;
        } else {

          if (streak > 0 || i > 0) {
            break;
          }
        }
      }
      current.setDate(current.getDate() - 1);
    }
    return streak;
  } catch (e) {
    console.error("Streak calc err:", e);
    return 0;
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { qrToken, device } = body;
    let { ipAddress } = body;

    if (ipAddress && ipAddress.startsWith("::ffff:")) {
      ipAddress = ipAddress.replace("::ffff:", "");
    }

    if (!qrToken) {
      return NextResponse.json(
        { status: "error", code: "INVALID", message: "QR Token is missing" },
        { status: 400 },
      );
    }

    const [empRows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM Employee WHERE qrToken = ?",
      [qrToken],
    );

    if (empRows.length === 0) {
      return NextResponse.json(
        { status: "error", code: "INVALID", message: "Invalid QR Code" },
        { status: 400 },
      );
    }

    const employee = empRows[0];

    const d = new Date();
    const dateStr = d.toISOString().split("T")[0];
    const dayName = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ][d.getDay()];

    const [settingsRows] = await db.query<RowDataPacket[]>(
      'SELECT `key`, `value` FROM Setting WHERE `key` IN ("attendance_cutoff", "org_working_days", "org_holidays")',
    );

    const parseValue = (val: unknown) => {
      if (typeof val !== "string") return val;
      try {
        const p = JSON.parse(val);
        if (
          typeof p === "string" &&
          (p.startsWith('"') || p.startsWith("{") || p.startsWith("["))
        )
          return JSON.parse(p);
        return p;
      } catch {
        return val;
      }
    };

    const settingsMap = new Map(
      settingsRows.map((r) => [r.key, parseValue(r.value)]),
    );

    const cutoffTime =
      (settingsMap.get("attendance_cutoff") as string) || "08:15";
    const workingDays = (settingsMap.get("org_working_days") as string[]) || [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
    ];
    const holidays =
      (settingsMap.get("org_holidays") as { date: string; name?: string }[]) ||
      [];

    if (!workingDays.includes(dayName)) {
      return NextResponse.json(
        {
          status: "error",
          code: "NON_WORKING_DAY",
          message: `Today (${dayName}) is not a scheduled working day.`,
        },
        { status: 400 },
      );
    }

    if (
      Array.isArray(holidays) &&
      holidays.some((h: { date: string }) => h.date === dateStr)
    ) {
      const h = holidays.find((h: { date: string }) => h.date === dateStr);
      return NextResponse.json(
        {
          status: "error",
          code: "HOLIDAY",
          message: `Today is a public holiday: ${h?.name || "Organisation Holiday"}`,
        },
        { status: 400 },
      );
    }

    if (ipAddress && device) {
      const [deviceLocks] = await db.query<RowDataPacket[]>(
        "SELECT staffId FROM AttendanceLog WHERE date = ? AND ipAddress = ? AND device = ? AND staffId != ? LIMIT 1",
        [dateStr, ipAddress, device, employee.staffId],
      );

      if (deviceLocks.length > 0) {

        await logAudit({
          action: "Blocked: Buddy Punching Attempt",
          actor: employee.name,
          target: employee.staffId,
          type: "Attendance",
          level: "Critical",
          status: "Blocked",
          detail: `Device already used by another staff member today. Device: ${device}, IP: ${ipAddress}`,
          req,
        });

        return NextResponse.json(
          {
            status: "error",
            code: "DEVICE_LOCKED",
            message:
              "This device has already been used to scan for another staff member today. Multi-person scans from one device are disabled.",
          },
          { status: 403 },
        );
      }
    }

    const [logRows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM AttendanceLog WHERE staffId = ? AND date = ?",
      [employee.staffId, dateStr],
    );

    if (logRows.length > 0) {
      const log = logRows[0];
      const streak = await calculateStreak(
        employee.staffId,
        holidays,
        workingDays,
      );
      
      const logDateStr = log.date instanceof Date
        ? log.date.toISOString().split("T")[0]
        : String(log.date).split("T")[0];

      if (!log.checkOut) {
        const checkOutTime = d.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });

        await db.execute(
          "UPDATE AttendanceLog SET checkOut = ? WHERE id = ?",
          [checkOutTime, log.id]
        );

        return NextResponse.json(
          {
            status: "checked_out",
            logId: log.id,
            employeeName: employee.name,
            staffId: employee.staffId,
            date: logDateStr,
            checkIn: log.checkIn,
            checkOut: checkOutTime,
            attendanceStatus: log.status,
            streak,
          },
          { status: 200 }
        );
      }

      return NextResponse.json(
        {
          status: "already_checked_out",
          logId: log.id,
          employeeName: employee.name,
          staffId: employee.staffId,
          date: logDateStr,
          checkIn: log.checkIn,
          checkOut: log.checkOut,
          attendanceStatus: log.status,
          streak,
        },
        { status: 200 },
      );
    }

    const checkInTime = d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const checkInHours = d.getHours();
    const checkInMinutes = d.getMinutes();
    const checkInTotalMins = checkInHours * 60 + checkInMinutes;

    const [cutoffH, cutoffM] = cutoffTime.split(":").map(Number);
    const cutoffTotalMins = (cutoffH || 8) * 60 + (cutoffM || 15);

    const isLate = checkInTotalMins > cutoffTotalMins;
    const attendanceStatus = isLate ? "Late" : "Present";

    const logId = uuidv4();
    await db.execute<ResultSetHeader>(
      `INSERT INTO AttendanceLog (id, staffId, date, checkIn, status, ipAddress, device)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        logId,
        employee.staffId,
        dateStr,
        checkInTime,
        attendanceStatus,
        ipAddress || "Unknown",
        device || "Unknown",
      ],
    );

    const streak = await calculateStreak(
      employee.staffId,
      holidays,
      workingDays,
    );

    return NextResponse.json(
      {
        status: "checked_in",
        logId,
        employeeName: employee.name,
        staffId: employee.staffId,
        date: dateStr,
        checkIn: checkInTime,
        attendanceStatus,
        streak,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error registering scan:", error);
    return NextResponse.json(
      { status: "error", code: "INTERNAL", message: "Server Error" },
      { status: 500 },
    );
  }
}

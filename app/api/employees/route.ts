import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { Employee } from "@/lib/employee";
import { v4 as uuidv4 } from "uuid";
import { logAudit } from "@/lib/audit";
import { getInitials } from "@/lib/avatar";

function toTitleCase(s: string) {
  const t = s.toLowerCase();
  return t.replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function GET() {
  try {
    const [rows] = await db.query<(Employee & RowDataPacket)[]>(
      `SELECT * FROM Employee 
       ORDER BY CAST(SUBSTRING(staffId, 10) AS UNSIGNED) ASC`,
    );
    return NextResponse.json(rows);
  } catch (error) {
    console.error("Database error [GET /api/employees]:", error);
    return NextResponse.json(
      { error: "Failed to fetch employees" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = body.name?.trim();
    const email = body.email?.trim();
    const phone = body.phone?.trim();
    const gender = body.gender?.trim();
    const departmentName = body.departmentName?.trim();
    const stationName = body.stationName?.trim();

    if (!name || !email || !departmentName) {
      return NextResponse.json(
        { error: "Missing required fields: name, email, and departmentName" },
        { status: 400 },
      );
    }

    const [idRows] = await db.query<RowDataPacket[]>(
      `SELECT staffId FROM Employee 
       WHERE staffId LIKE 'DVLA-NSS-%' 
       ORDER BY CAST(SUBSTRING(staffId, 10) AS UNSIGNED) DESC LIMIT 1`,
    );
    let nextNum = 1;
    if (idRows.length > 0) {
      const match = idRows[0].staffId.match(/DVLA-NSS-(\d{3,})/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }
    const staffId = `DVLA-NSS-${nextNum.toString().padStart(3, "0")}`;

    const qrToken = uuidv4();
    const fixedName = toTitleCase(name);
    const avatar = getInitials(fixedName);

    await db.query<ResultSetHeader>(
      `INSERT INTO Employee (staffId, name, email, phone, gender, departmentName, stationName, avatar, qrToken)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        staffId,
        fixedName,
        email,
        phone || null,
        gender || null,
        departmentName,
        stationName || null,
        avatar,
        qrToken,
      ],
    );

    await logAudit({
      action: `Added new employee: ${name} (${staffId})`,
      actor: "Admin",
      target: staffId,
      type: "Data",
      level: "Info",
      device: request.headers.get("user-agent") || "—",
    });

    return NextResponse.json(
      {
        message: "Employee created successfully ✅",
        staffId,
        qrToken,
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("Database error [POST /api/employees]:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      const message = (error as { message?: string }).message || "";
      if (message.includes("'email'")) {
        return NextResponse.json(
          { error: "Email already exist" },
          { status: 400 },
        );
      } else if (message.includes("'phone'")) {
        return NextResponse.json(
          { error: "Number already exist" },
          { status: 400 },
        );
      } else {
        return NextResponse.json(
          { error: "Record already exist" },
          { status: 400 },
        );
      }
    }

    return NextResponse.json(
      { error: "Failed to create employee" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const staffId = body.staffId?.trim();
    const name = body.name?.trim();
    const email = body.email?.trim();
    const phone = body.phone?.trim();
    const gender = body.gender?.trim();
    const departmentName = body.departmentName?.trim();
    const stationName = body.stationName?.trim();

    if (!staffId || !name || !email || !departmentName) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const fixedName = toTitleCase(name);
    const avatar = getInitials(fixedName);

    await db.query<ResultSetHeader>(
      `UPDATE Employee SET name = ?, email = ?, phone = ?, gender = ?, departmentName = ?, stationName = ?, avatar = ? WHERE staffId = ?`,
      [
        fixedName,
        email,
        phone || null,
        gender || null,
        departmentName,
        stationName || null,
        avatar,
        staffId,
      ],
    );

    await logAudit({
      action: `Updated employee record: ${name}`,
      actor: "Admin",
      target: staffId,
      type: "Data",
      level: "Info",
      device: request.headers.get("user-agent") || "—",
    });

    return NextResponse.json({ message: "Employee updated successfully" });
  } catch (error: unknown) {
    console.error("Database error [PUT /api/employees]:", error);
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      const message = (error as { message?: string }).message || "";
      if (message.includes("'email'")) {
        return NextResponse.json(
          { error: "Email already exist" },
          { status: 400 },
        );
      } else if (message.includes("'phone'")) {
        return NextResponse.json(
          { error: "Number already exist" },
          { status: 400 },
        );
      } else {
        return NextResponse.json(
          { error: "Record already exist" },
          { status: 400 },
        );
      }
    }
    return NextResponse.json(
      { error: "Failed to update employee" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { staffId } = body;

    if (!staffId) {
      return NextResponse.json({ error: "Missing staffId" }, { status: 400 });
    }

    await db.query<ResultSetHeader>(`DELETE FROM Employee WHERE staffId = ?`, [
      staffId,
    ]);

    await logAudit({
      action: `Deleted employee record ID: ${staffId}`,
      actor: "Admin",
      target: staffId,
      type: "Data",
      level: "Warning",
      device: request.headers.get("user-agent") || "—",
    });

    return NextResponse.json({ message: "Employee deleted" });
  } catch (error) {
    console.error("Database error [DELETE /api/employees]:", error);
    return NextResponse.json(
      { error: "Failed to delete employee" },
      { status: 500 },
    );
  }
}

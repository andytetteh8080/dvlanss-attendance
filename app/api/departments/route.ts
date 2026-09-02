import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { v4 as uuidv4 } from "uuid";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM Department ORDER BY name ASC",
    );
    return NextResponse.json(rows);
  } catch (error: unknown) {
    console.error("Error fetching departments:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to fetch departments";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, code } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Department name is required" },
        { status: 400 },
      );
    }

    const id = uuidv4();
    await db.execute<ResultSetHeader>(
      "INSERT INTO Department (id, name, code) VALUES (?, ?, ?)",
      [id, name, code || null],
    );

    await logAudit({
      action: `Created new department: ${name}`,
      actor: "Admin",
      target: name,
      type: "Data",
      level: "Info",
      device: req.headers.get("user-agent") || "—",
    });

    return NextResponse.json({ id, name, code }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating department:", error);
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      typeof (error as { code: unknown }).code === "string" &&
      (error as { code: string }).code === "ER_DUP_ENTRY"
    ) {
      return NextResponse.json(
        { error: `Department '${name}' already exists` },
        { status: 409 }, // 409 Conflict for duplicate resource
      );
    }
    return NextResponse.json(
      { error: "Failed to create department" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Department ID is required" },
        { status: 400 },
      );
    }

    const [deptRows] = await db.query<RowDataPacket[]>(
      "SELECT name FROM Department WHERE id = ?",
      [id],
    );
    if (deptRows.length === 0) {
      return NextResponse.json(
        { error: "Department not found" },
        { status: 404 },
      );
    }
    const deptName = deptRows[0].name;

    const [employees] = await db.query<RowDataPacket[]>(
      "SELECT COUNT(*) as count FROM Employee WHERE departmentName = ?",
      [deptName],
    );

    if (employees[0].count > 0) {
      return NextResponse.json(
        {
          error: `Cannot remove "${deptName}": It is currently assigned to ${employees[0].count} employee(s).`,
        },
        { status: 400 },
      );
    }

    const [result] = await db.execute<ResultSetHeader>(
      "DELETE FROM Department WHERE id = ?",
      [id],
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Failed to delete department" },
        { status: 500 },
      );
    }

    await logAudit({
      action: `Deleted department: ${deptName}`,
      actor: "Admin",
      target: deptName,
      type: "Data",
      level: "Warning",
      device: req.headers.get("user-agent") || "—",
    });

    return NextResponse.json({ success: true, message: "Department deleted" });
  } catch (error: unknown) {
    console.error("Error deleting department:", error);
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Internal server error during deletion";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

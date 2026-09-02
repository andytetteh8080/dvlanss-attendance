import { NextResponse } from "next/server";
import db from "@/lib/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { v4 as uuidv4 } from "uuid";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM Station ORDER BY name ASC",
    );
    return NextResponse.json(rows);
  } catch (error: unknown) {
    console.error("Error fetching stations:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to fetch stations";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, code } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Station name is required" },
        { status: 400 },
      );
    }

    const id = uuidv4();
    await db.execute<ResultSetHeader>(
      "INSERT INTO Station (id, name, code) VALUES (?, ?, ?)",
      [id, name, code || null],
    );

    await logAudit({
      action: `Created new station: ${name}`,
      actor: "Admin",
      target: name,
      type: "Data",
      level: "Info",
      device: req.headers.get("user-agent") || "—",
    });

    return NextResponse.json({ id, name, code }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating station:", error);
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      typeof (error as { code: unknown }).code === "string" &&
      (error as { code: string }).code === "ER_DUP_ENTRY"
    ) {
      return NextResponse.json(
        { error: `Station '${name}' already exists` },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Failed to create station" },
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
        { error: "Station ID is required" },
        { status: 400 },
      );
    }

    const [stationRows] = await db.query<RowDataPacket[]>(
      "SELECT name FROM Station WHERE id = ?",
      [id],
    );
    if (stationRows.length === 0) {
      return NextResponse.json(
        { error: "Station not found" },
        { status: 404 },
      );
    }
    const stationName = stationRows[0].name;

    const [employees] = await db.query<RowDataPacket[]>(
      "SELECT COUNT(*) as count FROM Employee WHERE stationName = ?",
      [stationName],
    );

    if (employees[0].count > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete station '${stationName}' because it is assigned to ${employees[0].count} employee(s).`,
        },
        { status: 400 },
      );
    }

    await db.execute("DELETE FROM Station WHERE id = ?", [id]);

    await logAudit({
      action: `Deleted station: ${stationName}`,
      actor: "Admin",
      target: stationName,
      type: "Data",
      level: "Warning",
      device: req.headers.get("user-agent") || "—",
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Error deleting station:", error);
    return NextResponse.json(
      { error: "Failed to delete station" },
      { status: 500 },
    );
  }
}

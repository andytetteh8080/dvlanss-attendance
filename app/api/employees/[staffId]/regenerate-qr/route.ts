import { NextResponse } from "next/server";
import db from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { logAudit } from "@/lib/audit";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ staffId: string }> },
) {
  try {
    const resolvedParams = await params;
    const staffId = resolvedParams.staffId;

    if (!staffId) {
      return NextResponse.json(
        { success: false, error: "Staff ID is required" },
        { status: 400 },
      );
    }

    const [empRows] = await db.query<RowDataPacket[]>(
      "SELECT name FROM Employee WHERE staffId = ?",
      [staffId],
    );

    if (empRows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Employee not found" },
        { status: 404 },
      );
    }

    const employeeName = empRows[0].name;
    const newQrToken = uuidv4();

    const [result] = await db.query<ResultSetHeader>(
      "UPDATE Employee SET qrToken = ? WHERE staffId = ?",
      [newQrToken, staffId],
    );

    if (result.affectedRows === 0) {
      console.warn(
        `[regenerate-qr] No employee found with staffId: ${staffId}`,
      );
      return NextResponse.json(
        { success: false, error: "Employee not found" },
        { status: 404 },
      );
    }

    await logAudit({
      action: `Regenerated QR Token for ${employeeName} (${staffId})`,
      actor: "Admin",
      target: staffId,
      type: "Data",
      level: "Warning",
      status: "Success",
      req: req,
    });

    return NextResponse.json({
      success: true,
      qrToken: newQrToken,
      message: "QR Token regenerated successfully",
    });
  } catch (error: unknown) {
    const err = error as Error;
    console.error("Error regenerating QR token:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Internal Server Error" },
      { status: 500 },
    );
  }
}

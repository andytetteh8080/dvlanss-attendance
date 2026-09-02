import { NextResponse } from "next/server";
import db from "@/lib/db";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { v4 as uuidv4 } from "uuid";
import { getInitials } from "@/lib/avatar";
import { logAudit } from "@/lib/audit";

function toTitleCase(s: string) {
  const t = s.toLowerCase();
  return t.replace(/\b\w/g, (c) => c.toUpperCase());
}

export type BulkEmployeeRow = {
  name: string;
  email: string;
  phone?: string;
  gender?: string;
  departmentName: string;
  stationName: string;
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rows: BulkEmployeeRow[] = body.employees;

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { error: "No employee rows provided" },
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
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }

    const results: {
      row: number;
      name: string;
      staffId?: string;
      error?: string;
    }[] = [];

    for (let i = 0; i < rows.length; i++) {
      const emp = rows[i];
      try {
        if (
          !emp.name?.trim() ||
          !emp.email?.trim() ||
          !emp.departmentName?.trim()
        ) {
          results.push({
            row: i + 1,
            name: emp.name || "(unnamed)",
            error: "Missing name, email, or department",
          });
          continue;
        }

        const staffId = `DVLA-NSS-${nextNum.toString().padStart(3, "0")}`;
        const qrToken = uuidv4();
        const fixedName = toTitleCase(emp.name.trim());
        const avatar = getInitials(fixedName);

        await db.query<ResultSetHeader>(
          `INSERT INTO Employee (staffId, name, email, phone, gender, departmentName, stationName, avatar, qrToken)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            staffId,
            fixedName,
            emp.email.trim(),
            emp.phone?.trim() || null,
            emp.gender?.trim() || null,
            emp.departmentName.trim(),
            emp.stationName?.trim() || null,
            avatar,
            qrToken,
          ],
        );

        results.push({ row: i + 1, name: fixedName, staffId });
        nextNum++;
      } catch (err: unknown) {
        let errorMessage = "Failed to insert";
        if (
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code: string }).code === "ER_DUP_ENTRY"
        ) {
          const message = (err as { message?: string }).message || "";
          if (message.includes("'email'")) {
            errorMessage = "Email already exist";
          } else if (message.includes("'phone'")) {
            errorMessage = "Number already exist";
          } else {
            errorMessage = "Record already exist";
          }
        }
        results.push({
          row: i + 1,
          name: emp.name || "(unnamed)",
          error: errorMessage,
        });
      }
    }

    const succeeded = results.filter((r) => r.staffId);
    const failed = results.filter((r) => r.error);

    await logAudit({
      action: `Bulk imported ${succeeded.length} employee(s) (${failed.length} failed)`,
      actor: "Admin",
      target: null,
      type: "Data",
      level: failed.length > 0 ? "Warning" : "Info",
      detail: `Total: ${rows.length}, Success: ${succeeded.length}, Failed: ${failed.length}`,
      req: request,
    });

    return NextResponse.json(
      { results, succeeded: succeeded.length, failed: failed.length },
      { status: 201 },
    );
  } catch (error) {
    console.error("Bulk import error:", error);
    return NextResponse.json({ error: "Bulk import failed" }, { status: 500 });
  }
}

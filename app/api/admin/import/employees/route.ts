import { NextResponse } from "next/server";
import db from "@/lib/db";
import * as XLSX from "xlsx";
import { logAudit } from "@/lib/audit";
import { v4 as uuidv4 } from "uuid";
import { getInitials } from "@/lib/avatar";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    if (!file)
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    interface EmployeeImportRow {
      staffId?: string | number;
      StaffId?: string | number;
      "Staff ID"?: string | number;
      number?: string | number; // Alias for Staff ID
      Number?: string | number;
      name?: string;
      Name?: string;
      "Full Name"?: string;
      email?: string;
      Email?: string;
      mail?: string; // Alias for Email
      Mail?: string;
      departmentName?: string;
      Department?: string;
      department?: string;
      "Department Name"?: string;
      stationName?: string;
      Station?: string;
      station?: string;
      "Station Name"?: string;
      phone?: string;
      Phone?: string;
      gender?: string;
      Gender?: string;
      qrToken?: string;
      qr_token?: string;
    }

    const rows = XLSX.utils.sheet_to_json(worksheet) as EmployeeImportRow[];

    if (rows.length === 0)
      return NextResponse.json({ error: "Empty file" }, { status: 400 });

    const toTitleCase = (str: string) => {
      if (!str) return "";
      return str
        .toLowerCase()
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    };

    let imported = 0;
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      for (const row of rows) {

        const staffId = (
          row.staffId ||
          row.StaffId ||
          row["Staff ID"] ||
          row.number ||
          row.Number
        )
          ?.toString()
          .trim();
        let name = (row.name || row.Name || row["Full Name"])
          ?.toString()
          .trim();
        const email = (row.email || row.Email || row.mail || row.Mail)
          ?.toString()
          .trim();

        if (!staffId || !name) continue;

        name = toTitleCase(name);
        const departmentName = (
          row.departmentName ||
          row.Department ||
          row.department ||
          row["Department Name"]
        )
          ?.toString()
          .trim();

        const stationName = (
          row.stationName ||
          row.Station ||
          row.station ||
          row["Station Name"]
        )
          ?.toString()
          .trim();

        if (!staffId || !name || !departmentName) continue;

                const phone = (row.phone || row.Phone)?.toString().trim() || null;
                let gender = (row.gender || row.Gender)?.toString().trim() || null;

                if (gender) {
                    const g = gender.toLowerCase().trim();
                    if (["male", "m", "man"].includes(g)) gender = "Male";
                    else if (["female", "f", "woman"].includes(g)) gender = "Female";
                    else gender = gender.charAt(0).toUpperCase() + gender.slice(1).toLowerCase();
                }

                const qrToken = (row.qrToken || row.qr_token)?.toString().trim() || uuidv4();
        const avatar = getInitials(name);

        await connection.execute(
          `INSERT INTO Employee (staffId, name, email, phone, gender, departmentName, stationName, avatar, qrToken)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE 
                        name = VALUES(name), 
                        email = VALUES(email), 
                        phone = VALUES(phone), 
                        gender = VALUES(gender), 
                        departmentName = VALUES(departmentName), 
                        stationName = VALUES(stationName),
                        avatar = VALUES(avatar),
                        qrToken = VALUES(qrToken)`,
          [
            staffId,
            name,
            email || `${staffId}@dvla.gov.gh`,
            phone,
            gender,
            departmentName,
            stationName || null,
            avatar,
            qrToken,
          ],
        );
        imported++;
      }
      await connection.commit();
    } catch (e) {
      await connection.rollback();
      throw e;
    } finally {
      connection.release();
    }

    await logAudit({
      action: `Imported ${imported} employees from Excel`,
      actor: "Admin",
      type: "Data",
      level: "Info",
      device: req.headers.get("user-agent") || "—",
    });

    return NextResponse.json({ success: true, imported });
  } catch (error: unknown) {
    console.error("Employee import error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to import employees", details: message },
      { status: 500 },
    );
  }
}

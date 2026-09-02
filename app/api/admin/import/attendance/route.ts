import { NextResponse } from "next/server";
import db from "@/lib/db";
import * as XLSX from "xlsx";
import { v4 as uuidv4 } from "uuid";
import { logAudit } from "@/lib/audit";

export async function POST(req: Request) {
    try {
        const formData = await req.formData();
        const file = formData.get("file") as File;
        if (!file) return NextResponse.json({ error: "No file uploaded" }, { status: 400 });

        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        interface AttendanceImportRow {
            id?: string; Id?: string; ID?: string;
            staffId?: string; StaffId?: string; "Staff ID"?: string;
            date?: string | number; Date?: string | number;
            checkIn?: string; CheckIn?: string; "Check In"?: string;
            status?: string; Status?: string;
            checkOut?: string; CheckOut?: string; "Check Out"?: string;
            ipAddress?: string; IpAddress?: string; "IP Address"?: string;
            device?: string; Device?: string;
        }
        
        const rows = XLSX.utils.sheet_to_json(worksheet) as AttendanceImportRow[];

        if (rows.length === 0) return NextResponse.json({ error: "Empty file" }, { status: 400 });

        let imported = 0;
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();
            for (const row of rows) {
                const id = (row.id || row.Id || row.ID || uuidv4())?.toString().trim() as string;
                const staffId = (row.staffId || row.StaffId || row["Staff ID"])?.toString().trim() as string;
                const dateVal = row.date || row.Date;
                const checkIn = (row.checkIn || row.CheckIn || row["Check In"])?.toString().trim() as string;
                const status = (row.status || row.Status)?.toString().trim() as string;

                if (!staffId || !dateVal || !checkIn || !status) continue;

                let finalDate = dateVal;
                if (typeof dateVal === "number") {
                    const d = new Date((dateVal - 25569) * 86400 * 1000);
                    finalDate = d.toISOString().split("T")[0];
                }

                const checkOut = (row.checkOut || row.CheckOut || row["Check Out"] || null)?.toString().trim() as string | null;
                const ipAddress = (row.ipAddress || row.IpAddress || row["IP Address"] || null)?.toString().trim() as string | null;
                const device = (row.device || row.Device || null)?.toString().trim() as string | null;

                const [empRows] = await connection.execute("SELECT staffId FROM Employee WHERE staffId = ?", [staffId]);
                if (!Array.isArray(empRows) || empRows.length === 0) continue;

                await connection.execute(
                    `INSERT INTO AttendanceLog (id, staffId, date, checkIn, checkOut, status, ipAddress, device)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE 
                        staffId = VALUES(staffId),
                        checkIn = VALUES(checkIn), 
                        checkOut = VALUES(checkOut), 
                        status = VALUES(status), 
                        ipAddress = VALUES(ipAddress), 
                        device = VALUES(device)`,
                    [id, staffId, finalDate, checkIn, checkOut, status, ipAddress, device]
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
            action: `Imported ${imported} attendance logs from Excel`,
            actor: "Admin",
            type: "Data",
            level: "Info",
            device: req.headers.get("user-agent") || "—"
        });

        return NextResponse.json({ success: true, imported });
    } catch (error: unknown) {
        console.error("Attendance import error:", error);
        const message = error instanceof Error ? error.message : "Unknown error";
        return NextResponse.json({ error: "Failed to import attendance", details: message }, { status: 500 });
    }
}

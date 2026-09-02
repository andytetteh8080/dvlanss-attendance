import db from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

type AuditParams = {
  action: string;
  actor?: string;
  target?: string | null;
  type?: "Auth" | "Attendance" | "Data" | "Settings";
  level?: "Info" | "Warning" | "Critical";
  status?: "Success" | "Blocked";
  device?: string;
  detail?: string;
  req?: Request;
};

export async function logAudit({
  action,
  actor = "System",
  target = null,
  type = "Data",
  level = "Info",
  status = "Success",
  device,
  detail = "",
  req,
}: AuditParams) {
  try {
    const id = uuidv4();
    const timestamp = new Date();

    // Auto-capture device from Request header if not explicitly passed
    const resolvedDevice = device ?? req?.headers.get("user-agent") ?? "—";

    await db.execute(
      `INSERT INTO AuditLog (id, timestamp, actor, action, target, type, level, status, device, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        timestamp,
        actor,
        action,
        target,
        type,
        level,
        status,
        resolvedDevice,
        detail,
      ]
    );
  } catch (err) {
    console.error("Failed to write to audit log:", err);
  }
}
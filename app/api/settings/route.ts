import { NextResponse } from "next/server";
import db from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import type { RowDataPacket } from "mysql2/promise";
import { logAudit } from "@/lib/audit";

type SettingRow = RowDataPacket & {
  id: string;
  key: string;
  value: string;
  category: string;
};

type SettingUpdate = {
  key: string;
  value: unknown;
  category?: string;
};

const ACTIVE_SETTINGS_KEYS = [
  "org_working_days",
  "org_holidays",
  "attendance_work_start",
  "attendance_work_end",
  "attendance_cutoff",
  "attendance_weekends",
  "attendance_auto_checkout",
  "security_session_hours",
  "security_audit_log",
  "qr_auto_regenerate",
  "network_base_url",
  "data_retention_days",
  "data_export_format",
];

const parseValue = (val: unknown): unknown => {
  if (typeof val !== "string") return val;
  try {
    const parsed = JSON.parse(val);
    if (
      typeof parsed === "string" &&
      (parsed.startsWith('"') ||
        parsed.startsWith("{") ||
        parsed.startsWith("["))
    ) {
      try {
        return JSON.parse(parsed);
      } catch {
        return parsed;
      }
    }
    return parsed;
  } catch {
    return val;
  }
};

async function ensureSchema(): Promise<void> {
  try {
    const [columns] = await db.query<RowDataPacket[]>(
      "SHOW COLUMNS FROM Setting",
    );
    const hasCategory = columns.some((c) => c.Field === "category");
    if (!hasCategory) {
      await db.execute(
        "ALTER TABLE Setting ADD COLUMN category VARCHAR(50) DEFAULT 'general'",
      );
    }

    await db.execute(
      `DELETE FROM Setting WHERE \`key\` NOT IN (${ACTIVE_SETTINGS_KEYS.map(() => "?").join(",")})`,
      ACTIVE_SETTINGS_KEYS,
    );
  } catch (e) {
    console.error("Schema check/cleanup failed:", e);
  }
}

export async function GET() {
  try {
    await ensureSchema();

    const [rows] = await db.query<SettingRow[]>("SELECT * FROM Setting");

    const settings = rows.map((row) => ({
      id: row.id,
      key: row.key,
      value: parseValue(row.value),
      category: row.category,
    }));

    return NextResponse.json(settings);
  } catch (error) {
    console.error("GET /settings error:", error);
    return NextResponse.json(
      { error: "Failed to fetch settings" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    await ensureSchema();

    const body = await req.json();

    if (Array.isArray(body?.updates)) {
      const updates = body.updates as SettingUpdate[];

      const validUpdates = updates.filter(
        (u): u is SettingUpdate =>
          !!u?.key && ACTIVE_SETTINGS_KEYS.includes(u.key),
      );

      for (const update of validUpdates) {
        await db.execute(
          `INSERT INTO Setting (id, \`key\`, value, category)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE value = VALUES(value), category = VALUES(category)`,
          [
            uuidv4(),
            update.key,
            JSON.stringify(update.value),
            update.category ?? "general",
          ],
        );
      }

      if (validUpdates.length > 0) {

        const updateKeys = validUpdates.map((u) => u.key);
        let action = `Updated ${validUpdates.length} settings`;

        if (updateKeys.includes("org_working_days")) {
          const days = validUpdates.find(
            (u) => u.key === "org_working_days",
          )?.value;
          const dayCount = Array.isArray(days) ? days.length : 0;
          action = `Updated working days to ${dayCount} days (plus ${validUpdates.length - 1} other changes)`;
        } else if (updateKeys.includes("attendance_cutoff")) {
          action = `Updated check-in cut-off time (plus ${validUpdates.length - 1} other changes)`;
        } else if (updateKeys.includes("qr_auto_regenerate")) {
          action = `Updated QR auto-regeneration settings (plus ${validUpdates.length - 1} other changes)`;
        }

        await logAudit({
          action,
          actor: "Admin",
          type: "Settings",
          level: "Info",
          req,
        });
      }

      return NextResponse.json({ updated: validUpdates.length });
    }

    const { key, value, category = "general" } = body as SettingUpdate;

    if (!key || !ACTIVE_SETTINGS_KEYS.includes(key)) {
      return NextResponse.json(
        { error: "Valid setting key is required" },
        { status: 400 },
      );
    }

    const jsonValue = JSON.stringify(value);

    const [existingRows] = await db.query<RowDataPacket[]>(
      "SELECT value FROM Setting WHERE `key` = ?",
      [key],
    );
    const exists = existingRows.length > 0;

    if (exists) {
      await db.execute(
        "UPDATE Setting SET value = ?, category = ? WHERE `key` = ?",
        [jsonValue, category, key],
      );
    } else {
      await db.execute(
        "INSERT INTO Setting (id, `key`, value, category) VALUES (?, ?, ?, ?)",
        [uuidv4(), key, jsonValue, category],
      );
    }

    let action = `${exists ? "Updated" : "Created"} setting: ${key}`;

    if (key === "org_working_days") {
      const dayCount = Array.isArray(value) ? value.length : 0;
      action = `Updated system working days to ${dayCount} days`;
    } else if (key === "attendance_cutoff") {
      action = `Updated check-in cut-off time to ${value}`;
    } else if (key === "qr_auto_regenerate") {
      const status =
        value === true || value === "true" ? "ENABLED" : "DISABLED";
      action = `QR Auto-regeneration ${status}`;
    } else if (key === "security_audit_log") {
      const status =
        value === true || value === "true" ? "ENABLED" : "DISABLED";
      action = `Security History Logging ${status}`;
    }

    await logAudit({
      action,
      actor: "Admin",
      target: key,
      type: "Settings",
      level: "Info",
      req,
    });

    return NextResponse.json(
      {
        key,
        value,
        category,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /settings error:", error);
    return NextResponse.json(
      { error: "Failed to save setting" },
      { status: 500 },
    );
  }
}

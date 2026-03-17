import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";
import type { RowDataPacket } from "mysql2/promise";

type SettingRow = RowDataPacket & {
    id: string;
    key: string;
    value: string;
    category: string;
};

const parseValue = (value: unknown) => {
    if (typeof value !== "string") return value;
    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
};

export async function GET() {
    try {
        const [rows] = await db.query('SELECT * FROM Setting');
        const settings = (rows as SettingRow[]).map((row) => ({
            id: row.id,
            key: row.key,
            value: parseValue(row.value),
            category: row.category
        }));
        return NextResponse.json(settings);
    } catch (error) {
        console.error("Error fetching settings:", error);
        return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const updates = Array.isArray(body?.updates) ? body.updates : null;
        if (updates) {
            for (const update of updates) {
                if (!update?.key) continue;
                const jsonValue = JSON.stringify(update.value);
                const category = update.category ?? "general";
                const id = uuidv4();
                await db.execute(
                    `INSERT INTO Setting (id, \`key\`, value, category)
                     VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE value = VALUES(value), category = VALUES(category)`,
                    [id, update.key, jsonValue, category]
                );
            }
            return NextResponse.json({ updated: updates.length });
        }
        const { key, value, category } = body;
        const jsonValue = JSON.stringify(value);

        // Check if setting already exists
        const [existing] = await db.query('SELECT id FROM Setting WHERE \`key\` = ?', [key]);
        const exists = (existing as { id: string }[]).length > 0;

        if (exists) {
            await db.execute(
                `UPDATE Setting SET value = ?, category = ? WHERE \`key\` = ?`,
                [jsonValue, category, key]
            );
        } else {
            const id = uuidv4();
            await db.execute(
                `INSERT INTO Setting (id, \`key\`, value, category) VALUES (?, ?, ?, ?)`,
                [id, key, jsonValue, category]
            );
        }

        const [rows] = await db.query('SELECT * FROM Setting WHERE \`key\` = ?', [key]);
        const setting = (rows as SettingRow[])[0];

        return NextResponse.json({
            id: setting.id,
            key: setting.key,
            value: parseValue(setting.value),
            category: setting.category
        }, { status: 201 });
    } catch (error) {
        console.error("Error saving setting:", error);
        return NextResponse.json({ error: "Failed to save setting" }, { status: 500 });
    }
}

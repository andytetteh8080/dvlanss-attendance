import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function GET() {
    try {
        const [rows] = await db.query('SELECT * FROM Department ORDER BY name ASC');
        return NextResponse.json(rows);
    } catch (error) {
        console.error("Error fetching departments:", error);
        return NextResponse.json({ error: "Failed to fetch departments" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { name } = body;

        if (!name) {
            return NextResponse.json({ error: "Department name is required" }, { status: 400 });
        }

        const id = uuidv4();
        await db.execute('INSERT INTO Department (id, name) VALUES (?, ?)', [id, name]);

        return NextResponse.json({ id, name }, { status: 201 });
    } catch (error) {
        console.error("Error creating department:", error);
        return NextResponse.json({ error: "Failed to create department" }, { status: 500 });
    }
}

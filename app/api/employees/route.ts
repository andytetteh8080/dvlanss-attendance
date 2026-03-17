import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const fields = searchParams.get("fields");
        if (fields === "basic") {
            const [rows] = await db.query(`
                SELECT staffId, name, departmentName, gender
                FROM Employee
                ORDER BY name ASC
            `);
            return NextResponse.json(rows);
        }
        const [rows] = await db.query(`
            SELECT e.*, d.name as departmentName 
            FROM Employee e
            LEFT JOIN Department d ON e.departmentName = d.name
            ORDER BY e.name ASC
        `);
        return NextResponse.json(rows);
    } catch (error) {
        console.error("Error fetching employees:", error);
        return NextResponse.json({ error: "Failed to fetch employees" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { staffId, name, email, phone, gender, departmentName, status, avatar, qrToken, dateAdded } = body;

        const id = uuidv4();
        await db.execute(
            `INSERT INTO Employee (id, staffId, name, email, phone, gender, departmentName, status, avatar, qrToken, dateAdded)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, staffId, name, email, phone, gender, departmentName, status, avatar || null, qrToken, dateAdded]
        );

        const newEmployee = { id, staffId, name, email, phone, gender, departmentName, status, avatar, qrToken, dateAdded };
        return NextResponse.json(newEmployee, { status: 201 });
    } catch (error) {
        console.error("Error creating employee:", error);
        return NextResponse.json({ error: "Failed to create employee" }, { status: 500 });
    }
}

export async function PUT(req: Request) {
    try {
        const body = await req.json();
        const { employeeId, name, email, phone, gender, departmentName } = body;

        await db.execute(
            `UPDATE Employee 
             SET name = ?, email = ?, phone = ?, gender = ?, departmentName = ?
             WHERE id = ?`,
            [name, email, phone, gender, departmentName, employeeId]
        );

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error updating employee:", error);
        return NextResponse.json({ error: "Failed to update employee" }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    try {
        const body = await req.json();
        const { employeeId } = body;

        await db.execute(
            "DELETE FROM Employee WHERE id = ?",
            [employeeId]
        );

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting employee:", error);
        return NextResponse.json({ error: "Failed to delete employee" }, { status: 500 });
    }
}

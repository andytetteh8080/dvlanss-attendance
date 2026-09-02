import { NextResponse } from "next/server";
import db from "@/lib/db";
import bcrypt from "bcryptjs";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: Request) {
  try {

    await db.query(`
      CREATE TABLE IF NOT EXISTS Admin (
        id VARCHAR(36) PRIMARY KEY,
        username VARCHAR(100) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const [existing] = await db.query<RowDataPacket[]>(
      "SELECT id FROM Admin LIMIT 1",
    );
    if (existing.length > 0) {
      return NextResponse.json(
        {
          error: "Setup already completed",
          message:
            "An admin account already exists. For security, this endpoint is now disabled.",
        },
        { status: 403 },
      );
    }

    let body;
    try {
      body = await req.json();
    } catch (e) {
      console.error("[auth/setup] JSON parse error", e);
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { username, password } = body;
    if (!username?.trim() || !password?.trim()) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 },
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 },
      );
    }

    const id = uuidv4();
    const password_hash = await bcrypt.hash(password, 12);

    await db.query<ResultSetHeader>(
      "INSERT INTO Admin (id, username, password_hash) VALUES (?, ?, ?)",
      [id, username.trim(), password_hash],
    );

    return NextResponse.json(
      {
        ok: true,
        message: `Admin account "${username.trim()}" created successfully. You can now log in at /login.`,
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    const err = error as Error;
    console.error("[auth/setup]", err);
    return NextResponse.json(
      { error: "Setup failed", details: err.message || "Unknown error" },
      { status: 500 },
    );
  }
}

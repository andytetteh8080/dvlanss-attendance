import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { RowDataPacket } from 'mysql2';

export async function GET() {
  try {
    const [rows] = await db.query<RowDataPacket[]>('SELECT 1 + 1 AS result');
    return NextResponse.json({
      message: 'Database connected successfully! ',
      result: rows[0].result,
    });
  } catch (error) {
    console.error('Database connection failed:', error);
    return NextResponse.json(
      { error: 'Database connection failed ' },
      { status: 500 }
    );
  }
}
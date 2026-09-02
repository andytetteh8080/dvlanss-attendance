import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { logAudit } from '@/lib/audit';

export async function DELETE(request: Request) {
  try {
    await db.query(
      `DELETE FROM AttendanceLog`
    );

    await logAudit({
      action: `Manual Override: Cleared all attendance records`,
      actor: "Admin",
      target: "All Attendance Logs",
      type: "Data",
      level: "Critical",
      device: request.headers.get("user-agent") || "—"
    });

    return NextResponse.json({ message: 'All attendance records cleared' });
  } catch (error) {
    console.error('Database error [DELETE /api/attendance/clear-all]:', error);
    return NextResponse.json({ error: 'Failed to clear attendance records' }, { status: 500 });
  }
}

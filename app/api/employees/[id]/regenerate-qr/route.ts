import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const newQrToken = uuidv4();

        // Update the employee record with the new token
        await db.execute(
            "UPDATE Employee SET qrToken = ? WHERE id = ?",
            [newQrToken, id]
        );

        return NextResponse.json({ success: true, qrToken: newQrToken });
    } catch (error) {
        console.error("Error regenerating QR token:", error);
        return NextResponse.json({ error: "Failed to regenerate QR token" }, { status: 500 });
    }
}

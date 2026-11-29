import { NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  await connection();
  try {
    await prisma.$runCommandRaw({ ping: 1 });
    return NextResponse.json({
      success: true,
      data: { status: "ok", database: "connected (mongodb)" },
    });
  } catch (error) {
    console.error("[HEALTH_CHECK_FAILED]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "MongoDB connection failed. Check DATABASE_URL and Atlas Network Access.",
        },
      },
      { status: 503 }
    );
  }
}

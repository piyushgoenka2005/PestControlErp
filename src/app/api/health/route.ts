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
    const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());
    const errorName = error instanceof Error ? error.name : "UnknownError";
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          hasDatabaseUrl,
          errorName,
          message: hasDatabaseUrl
            ? "MongoDB connection failed. Allow 0.0.0.0/0 in MongoDB Atlas Network Access and verify the credentials in Vercel DATABASE_URL."
            : "DATABASE_URL is not configured in the deployment environment variables.",
        },
      },
      { status: 503 }
    );
  }
}

import type { NextRequest } from "next/server";
import type { UserRole } from "@prisma/client";
import { getSessionFromRequest, type SessionPayload } from "@/lib/auth";

/**
 * Auth gating is disabled for the admin web dashboard.
 * When a Bearer token is present (e.g., future mobile client), returns its payload;
 * otherwise returns null without blocking access.
 */
export async function requireApiSession(
  req: NextRequest,
  _allowedRoles?: UserRole[]
): Promise<SessionPayload | null> {
  try {
    return await getSessionFromRequest(req);
  } catch {
    return null;
  }
}

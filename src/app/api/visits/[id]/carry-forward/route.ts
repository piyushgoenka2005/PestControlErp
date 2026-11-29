import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { visitService } from "@/server/services/visit.service";
import { carryForwardVisitSchema } from "@/server/validations/visit";

export async function POST(
  req: NextRequest,
  ctx: RouteContext<"/api/visits/[id]/carry-forward">
) {
  try {
    const session = await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER"]);
    const { id } = await ctx.params;
    const body = await req.json();
    const input = carryForwardVisitSchema.parse(body);
    const nextVisit = await visitService.carryForward(id, input, session?.sub);
    return ok(nextVisit, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

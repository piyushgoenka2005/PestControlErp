import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { visitService } from "@/server/services/visit.service";
import { updateVisitSchema } from "@/server/validations/visit";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/visits/[id]">) {
  try {
    await requireApiSession(req);
    const { id } = await ctx.params;
    const visit = await visitService.getById(id);
    return ok(visit);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/visits/[id]">) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER", "TECHNICIAN"]);
    const { id } = await ctx.params;
    const body = await req.json();
    const input = updateVisitSchema.parse(body);
    const updated = await visitService.update(id, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

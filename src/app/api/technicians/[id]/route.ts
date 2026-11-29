import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { technicianService } from "@/server/services/technician.service";
import { updateTechnicianSchema } from "@/server/validations/technician";

export async function GET(
  req: NextRequest,
  ctx: RouteContext<"/api/technicians/[id]">
) {
  try {
    await requireApiSession(req);
    const { id } = await ctx.params;
    const technician = await technicianService.getById(id);
    return ok(technician);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  ctx: RouteContext<"/api/technicians/[id]">
) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER"]);
    const { id } = await ctx.params;
    const body = await req.json();
    const input = updateTechnicianSchema.parse(body);
    const updated = await technicianService.update(id, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

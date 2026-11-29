import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { siteService } from "@/server/services/site.service";
import { updateSiteSchema } from "@/server/validations/site";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/sites/[id]">) {
  try {
    await requireApiSession(req);
    const { id } = await ctx.params;
    const site = await siteService.getById(id);
    return ok(site);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/sites/[id]">) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER"]);
    const { id } = await ctx.params;
    const body = await req.json();
    const input = updateSiteSchema.parse(body);
    const updated = await siteService.update(id, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

import type { NextRequest } from "next/server";
import type { PropertyType } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { siteService } from "@/server/services/site.service";
import { createSiteSchema } from "@/server/validations/site";

export async function GET(req: NextRequest) {
  try {
    await requireApiSession(req);
    const sp = req.nextUrl.searchParams;
    const propertyType = sp.get("propertyType") as PropertyType | null;

    const result = await siteService.list({
      customerId: sp.get("customerId") ?? undefined,
      area: sp.get("area") ?? undefined,
      propertyType: propertyType ?? undefined,
      search: sp.get("search") ?? undefined,
      page: Number(sp.get("page") ?? "1") || 1,
      pageSize: Math.min(Number(sp.get("pageSize") ?? "50") || 50, 200),
    });

    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER"]);
    const body = await req.json();
    const input = createSiteSchema.parse(body);
    const created = await siteService.create(input);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

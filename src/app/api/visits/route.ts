import type { NextRequest } from "next/server";
import type { VisitStatus } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { visitService } from "@/server/services/visit.service";
import { createVisitSchema } from "@/server/validations/visit";

export async function GET(req: NextRequest) {
  try {
    await requireApiSession(req);
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") as VisitStatus | null;

    const visits = await visitService.list({
      dateStr: sp.get("date") ?? undefined,
      fromDateStr: sp.get("fromDate") ?? undefined,
      toDateStr: sp.get("toDate") ?? undefined,
      status: status ?? undefined,
      area: sp.get("area") ?? undefined,
      serviceType: sp.get("serviceType") ?? undefined,
      technicianId: sp.get("technicianId") ?? undefined,
      customerId: sp.get("customerId") ?? undefined,
      search: sp.get("search") ?? undefined,
      limit: Math.min(Number(sp.get("limit") ?? "1000") || 1000, 2000),
    });

    return ok(visits);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER"]);
    const body = await req.json();
    const input = createVisitSchema.parse(body);
    const created = await visitService.create(input, session?.sub);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

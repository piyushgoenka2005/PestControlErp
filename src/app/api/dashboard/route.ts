import type { NextRequest } from "next/server";
import type { VisitStatus } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { dashboardService } from "@/server/services/dashboard.service";

export async function GET(req: NextRequest) {
  try {
    await requireApiSession(req);
    const sp = req.nextUrl.searchParams;
    const statusParam = sp.get("status");

    const data = await dashboardService.getDashboardData({
      dateStr: sp.get("date") ?? undefined,
      search: sp.get("search") ?? undefined,
      status: statusParam ? (statusParam as VisitStatus) : undefined,
      area: sp.get("area") ?? undefined,
      serviceType: sp.get("serviceType") ?? undefined,
      technicianId: sp.get("technicianId") ?? undefined,
    });

    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

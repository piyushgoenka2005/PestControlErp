import type { NextRequest } from "next/server";
import type { TechnicianAvailability } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { technicianService } from "@/server/services/technician.service";
import { createTechnicianSchema } from "@/server/validations/technician";

export async function GET(req: NextRequest) {
  try {
    await requireApiSession(req);
    const sp = req.nextUrl.searchParams;
    const availability = sp.get("availabilityStatus") as TechnicianAvailability | null;
    const isActiveParam = sp.get("isActive");

    const technicians = await technicianService.list({
      search: sp.get("search") ?? undefined,
      availabilityStatus: availability ?? undefined,
      isActive:
        isActiveParam === "true" ? true : isActiveParam === "false" ? false : undefined,
      dateStr: sp.get("date") ?? undefined,
    });

    return ok(technicians);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER"]);
    const body = await req.json();
    const input = createTechnicianSchema.parse(body);
    const created = await technicianService.create(input);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

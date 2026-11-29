import type { NextRequest } from "next/server";
import type { CustomerType } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { customerService } from "@/server/services/customer.service";
import { createCustomerSchema } from "@/server/validations/customer";

export async function GET(req: NextRequest) {
  try {
    await requireApiSession(req);
    const sp = req.nextUrl.searchParams;
    const type = sp.get("type") as CustomerType | null;
    const isActiveParam = sp.get("isActive");
    const page = Number(sp.get("page") ?? "1");
    const pageSize = Number(sp.get("pageSize") ?? "50");

    const result = await customerService.list({
      search: sp.get("search") ?? undefined,
      type: type ?? undefined,
      isActive:
        isActiveParam === "true" ? true : isActiveParam === "false" ? false : undefined,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      pageSize: Number.isFinite(pageSize) && page > 0 ? Math.min(pageSize, 200) : 50,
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
    const input = createCustomerSchema.parse(body);
    const created = await customerService.create(input);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

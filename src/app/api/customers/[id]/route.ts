import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { customerService } from "@/server/services/customer.service";
import { updateCustomerSchema } from "@/server/validations/customer";

export async function GET(
  req: NextRequest,
  ctx: RouteContext<"/api/customers/[id]">
) {
  try {
    await requireApiSession(req);
    const { id } = await ctx.params;
    const customer = await customerService.getById(id);
    return ok(customer);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  ctx: RouteContext<"/api/customers/[id]">
) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER"]);
    const { id } = await ctx.params;
    const body = await req.json();
    const input = updateCustomerSchema.parse(body);
    const updated = await customerService.update(id, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  ctx: RouteContext<"/api/customers/[id]">
) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER"]);
    const { id } = await ctx.params;
    const archived = await customerService.archive(id);
    return ok(archived);
  } catch (error) {
    return handleApiError(error);
  }
}

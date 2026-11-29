import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { contractService } from "@/server/services/contract.service";
import { updateContractStatusSchema } from "@/server/validations/contract";

export async function GET(
  req: NextRequest,
  ctx: RouteContext<"/api/contracts/[id]">
) {
  try {
    await requireApiSession(req);
    const { id } = await ctx.params;
    const contract = await contractService.getById(id);
    return ok(contract);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  ctx: RouteContext<"/api/contracts/[id]">
) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER"]);
    const { id } = await ctx.params;
    const body = await req.json();
    const input = updateContractStatusSchema.parse(body);
    const updated = await contractService.updateStatus(id, input);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

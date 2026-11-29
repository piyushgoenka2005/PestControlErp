import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { contractService } from "@/server/services/contract.service";

export async function POST(
  req: NextRequest,
  ctx: RouteContext<"/api/contracts/[id]/generate-visits">
) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER"]);
    const { id } = await ctx.params;
    const result = await contractService.generateVisitsForContract(id);
    return ok(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

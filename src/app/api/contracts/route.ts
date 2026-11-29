import type { NextRequest } from "next/server";
import type { ContractStatus } from "@prisma/client";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { contractService } from "@/server/services/contract.service";
import { createContractSchema } from "@/server/validations/contract";

export async function GET(req: NextRequest) {
  try {
    await requireApiSession(req);
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") as ContractStatus | null;

    const contracts = await contractService.list({
      customerId: sp.get("customerId") ?? undefined,
      status: status ?? undefined,
      search: sp.get("search") ?? undefined,
    });

    return ok(contracts);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER"]);
    const body = await req.json();
    const input = createContractSchema.parse(body);
    const created = await contractService.create(input);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

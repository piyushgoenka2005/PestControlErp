import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { importRepo } from "@/server/repositories/import.repo";

export async function GET(req: NextRequest) {
  try {
    await requireApiSession(req);
    const sp = req.nextUrl.searchParams;
    const batchId = sp.get("batchId");
    if (batchId) {
      const batch = await importRepo.getBatchWithRows(batchId);
      return ok(batch);
    }
    const batches = await importRepo.listBatches(25);
    return ok(batches);
  } catch (error) {
    return handleApiError(error);
  }
}

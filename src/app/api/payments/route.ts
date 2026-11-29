import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { handleApiError, ok } from "@/lib/api-response";
import { paymentService } from "@/server/services/payment.service";
import { recordPaymentSchema } from "@/server/validations/payment";

export async function GET(req: NextRequest) {
  try {
    await requireApiSession(req);
    const overview = await paymentService.getOverview();
    return ok(overview);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireApiSession(req);
    const body = await req.json();
    const input = recordPaymentSchema.parse(body);
    const payment = await paymentService.recordPayment(input, session?.sub);
    return ok(payment, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

import { Suspense } from "react";
import { connection } from "next/server";
import { paymentService } from "@/server/services/payment.service";
import { PaymentsClient } from "@/components/payments/payments-client";

async function PaymentsContent() {
  await connection();
  const overview = await paymentService.getOverview();
  return <PaymentsClient initialData={overview} />;
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading payments...</div>}>
      <PaymentsContent />
    </Suspense>
  );
}

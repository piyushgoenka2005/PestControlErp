import { Suspense } from "react";
import { connection } from "next/server";
import { loadServerData } from "@/lib/server-query";
import { paymentService } from "@/server/services/payment.service";
import { PaymentsClient } from "@/components/payments/payments-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

async function PaymentsContent() {
  await connection();
  const result = await loadServerData(() => paymentService.getOverview(), "payments");

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  return <PaymentsClient initialData={result.data} />;
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading payments...</div>}>
      <PaymentsContent />
    </Suspense>
  );
}

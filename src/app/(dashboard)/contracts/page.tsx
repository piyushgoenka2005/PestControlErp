import { Suspense } from "react";
import { connection } from "next/server";
import { formatDateISO } from "@/lib/date";
import { loadServerData } from "@/lib/server-query";
import { contractService } from "@/server/services/contract.service";
import { customerService } from "@/server/services/customer.service";
import { ContractsClient } from "@/components/contracts/contracts-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

async function ContractsContent() {
  await connection();
  const result = await loadServerData(
    () =>
      Promise.all([
        contractService.list(),
        customerService.list({ page: 1, pageSize: 200 }),
      ]),
    "contracts"
  );

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  const [contracts, customerResult] = result.data;

  return (
    <ContractsClient
      initialContracts={contracts.map((c) => {
        const received = c.payments.reduce((sum, p) => sum + Number(p.amount), 0);
        const sites =
          c.contractSites.length > 0
            ? c.contractSites.map((cs) => cs.site)
            : c.site
              ? [c.site]
              : [];

        return {
          id: c.id,
          contractNumber: c.contractNumber,
          siteCount: c.siteCount,
          startDate: formatDateISO(c.startDate),
          endDate: formatDateISO(c.endDate),
          totalAmount: c.totalAmount.toString(),
          advanceAmount: c.advanceAmount.toString(),
          receivedAmount: received.toFixed(2),
          gstApplicable: c.gstApplicable,
          gstin: c.gstin,
          paymentFrequency: c.paymentFrequency,
          preferredDays: c.preferredDays,
          preferredWeeks: c.preferredWeeks,
          preferredShift: c.preferredShift,
          preferredTime: c.preferredTime,
          callBeforeVisit: c.callBeforeVisit,
          constraintNotes: c.constraintNotes,
          status: c.status,
          customer: c.customer,
          sites,
          services: c.services,
          _count: { visits: c._count.visits, payments: c._count.payments },
        };
      })}
      customers={customerResult.items.map((c) => ({
        id: c.id,
        name: c.name,
        companyName: c.companyName,
        sites: c.sites.map((s) => ({ id: s.id, siteName: s.siteName, area: s.area })),
      }))}
    />
  );
}

export default function ContractsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading contracts...</div>}>
      <ContractsContent />
    </Suspense>
  );
}

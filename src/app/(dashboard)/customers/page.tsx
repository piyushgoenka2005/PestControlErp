import { Suspense } from "react";
import { connection } from "next/server";
import { loadServerData } from "@/lib/server-query";
import { customerService } from "@/server/services/customer.service";
import { CustomersClient } from "@/components/customers/customers-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

async function CustomersContent() {
  await connection();
  const result = await loadServerData(
    () => customerService.list({ page: 1, pageSize: 100 }),
    "customers"
  );

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  return (
    <CustomersClient
      initialItems={result.data.items}
      initialTotal={result.data.total}
    />
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading customers...</div>}>
      <CustomersContent />
    </Suspense>
  );
}

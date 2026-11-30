import { Suspense } from "react";
import { connection } from "next/server";
import { loadServerData } from "@/lib/server-query";
import { customerService } from "@/server/services/customer.service";
import { siteService } from "@/server/services/site.service";
import { SitesClient } from "@/components/sites/sites-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

async function SitesContent() {
  await connection();
  const result = await loadServerData(
    () =>
      Promise.all([
        siteService.list({ page: 1, pageSize: 100 }),
        customerService.list({ page: 1, pageSize: 200 }),
      ]),
    "sites"
  );

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  const [siteResult, customerResult] = result.data;

  return (
    <SitesClient
      initialSites={siteResult.items}
      customers={customerResult.items.map((c) => ({
        id: c.id,
        name: c.name,
        companyName: c.companyName,
      }))}
    />
  );
}

export default function SitesPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading sites...</div>}>
      <SitesContent />
    </Suspense>
  );
}

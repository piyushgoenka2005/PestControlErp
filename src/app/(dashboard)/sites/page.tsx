import { Suspense } from "react";
import { connection } from "next/server";
import { customerService } from "@/server/services/customer.service";
import { siteService } from "@/server/services/site.service";
import { SitesClient } from "@/components/sites/sites-client";

async function SitesContent() {
  await connection();
  const [siteResult, customerResult] = await Promise.all([
    siteService.list({ page: 1, pageSize: 100 }),
    customerService.list({ page: 1, pageSize: 200 }),
  ]);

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

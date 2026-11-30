import { Suspense } from "react";
import { connection } from "next/server";
import { formatDateISO } from "@/lib/date";
import { loadServerData } from "@/lib/server-query";
import { customerService } from "@/server/services/customer.service";
import { technicianService } from "@/server/services/technician.service";
import { visitService } from "@/server/services/visit.service";
import { ScheduleClient } from "@/components/schedule/schedule-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

async function ScheduleContent() {
  await connection();
  const result = await loadServerData(
    () =>
      Promise.all([
        visitService.list({ limit: 200 }),
        customerService.list({ page: 1, pageSize: 200 }),
        technicianService.list({ isActive: true }),
      ]),
    "schedule"
  );

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  const [visits, customerResult, technicians] = result.data;

  return (
    <ScheduleClient
      initialVisits={visits.map((v) => ({
        id: v.id,
        customerId: v.customer.id,
        customerName: v.customer.name,
        companyName: v.customer.companyName,
        phone: v.customer.phone,
        siteName: v.site.siteName,
        address: v.site.address,
        area: v.site.area,
        serviceType: v.serviceType,
        scheduledDate: formatDateISO(v.scheduledDate),
        originalScheduledDate: formatDateISO(v.originalScheduledDate),
        status: v.status,
        priority: v.priority,
        technicianId: v.assignments[0]?.technician.id ?? null,
        technicianName: v.assignments[0]?.technician.name ?? null,
        carriedForwardFromVisitId: v.carriedForwardFromVisitId,
      }))}
      customers={customerResult.items.map((c) => ({
        id: c.id,
        name: c.name,
        companyName: c.companyName,
        sites: c.sites.map((s) => ({ id: s.id, siteName: s.siteName, area: s.area })),
      }))}
      technicians={technicians.map((t) => ({ id: t.id, name: t.name }))}
    />
  );
}

export default function SchedulePage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading schedule...</div>}>
      <ScheduleContent />
    </Suspense>
  );
}

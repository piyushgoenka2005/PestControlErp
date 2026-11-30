import { Suspense } from "react";
import { connection } from "next/server";
import {
  formatDateISO,
  getMonthGridRange,
  getTodayDateISO,
  parseDateOnly,
} from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { loadServerData } from "@/lib/server-query";
import { customerService } from "@/server/services/customer.service";
import { technicianService } from "@/server/services/technician.service";
import { visitService } from "@/server/services/visit.service";
import { ScheduleClient } from "@/components/schedule/schedule-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

async function resolveInitialScheduleMonth(): Promise<string> {
  const currentYM = getTodayDateISO().slice(0, 7);
  const { monthStartISO, monthEndISO } = getMonthGridRange(currentYM);
  const monthStart = parseDateOnly(monthStartISO);
  const monthEnd = parseDateOnly(monthEndISO);

  const countInCurrentMonth = await prisma.serviceVisit.count({
    where: { scheduledDate: { gte: monthStart, lte: monthEnd } },
  });
  if (countInCurrentMonth > 0) {
    return currentYM;
  }

  const nextVisit = await prisma.serviceVisit.findFirst({
    where: { scheduledDate: { gte: monthStart } },
    orderBy: { scheduledDate: "asc" },
    select: { scheduledDate: true },
  });
  if (nextVisit) {
    return formatDateISO(nextVisit.scheduledDate).slice(0, 7);
  }

  const latestVisit = await prisma.serviceVisit.findFirst({
    orderBy: { scheduledDate: "desc" },
    select: { scheduledDate: true },
  });
  return latestVisit ? formatDateISO(latestVisit.scheduledDate).slice(0, 7) : currentYM;
}

async function ScheduleContent() {
  await connection();
  const result = await loadServerData(async () => {
    const initialMonth = await resolveInitialScheduleMonth();
    const { gridStartISO, gridEndISO } = getMonthGridRange(initialMonth);
    const [visits, customerResult, technicians] = await Promise.all([
      visitService.list({
        fromDateStr: gridStartISO,
        toDateStr: gridEndISO,
        limit: 2000,
      }),
      customerService.list({ page: 1, pageSize: 200 }),
      technicianService.list({ isActive: true }),
    ]);
    return { initialMonth, visits, customerResult, technicians };
  }, "schedule");

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  const { initialMonth, visits, customerResult, technicians } = result.data;

  return (
    <ScheduleClient
      initialMonth={initialMonth}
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

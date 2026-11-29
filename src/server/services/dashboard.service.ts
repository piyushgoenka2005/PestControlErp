import { addDaysUTC, formatDateISO, getTodayDateISO, parseDateOnly } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { PENDING_VISIT_STATUSES } from "@/modules/services/constants";
import { customerRepo } from "@/server/repositories/customer.repo";
import { siteRepo } from "@/server/repositories/site.repo";
import { visitRepo } from "@/server/repositories/visit.repo";
import type { DashboardData, ScheduleVisitRow } from "@/types/domain";
import type { VisitStatus } from "@prisma/client";

export interface DashboardQueryParams {
  dateStr?: string;
  search?: string;
  status?: VisitStatus;
  area?: string;
  serviceType?: string;
  technicianId?: string;
}

function mapVisitRow(v: Awaited<ReturnType<typeof visitRepo.findMany>>[number]): ScheduleVisitRow {
  const currentAssignment = v.assignments[0];
  return {
    id: v.id,
    visitCode: v.visitCode,
    customerId: v.customer.id,
    customerName: v.customer.name,
    customerType: v.customer.type,
    companyName: v.customer.companyName,
    siteId: v.site.id,
    siteName: v.site.siteName,
    contactNumber: v.customer.phone ?? "",
    address: v.site.address,
    area: v.site.area,
    serviceType: v.serviceType,
    scheduledDate: formatDateISO(v.scheduledDate),
    originalScheduledDate: formatDateISO(v.originalScheduledDate),
    assignedTechnicianId: currentAssignment?.technician.id ?? null,
    assignedTechnicianName: currentAssignment?.technician.name ?? null,
    status: v.status,
    priority: v.priority,
    source: v.source,
    reminderScheduled: v.reminderScheduled,
    carriedForwardFromVisitId: v.carriedForwardFromVisitId,
    completionNotes: v.completionNotes,
    adminNotes: v.adminNotes,
    updatedAt: v.updatedAt.toISOString(),
  };
}

export const dashboardService = {
  async getDashboardData(params: DashboardQueryParams = {}): Promise<DashboardData> {
    const selectedIso = params.dateStr || getTodayDateISO();
    const selectedDate = parseDateOnly(selectedIso);
    const chartStart = addDaysUTC(selectedDate, -3);
    const chartEnd = addDaysUTC(selectedDate, 3);
    const upcomingEnd = addDaysUTC(selectedDate, 14);

    const [
      totalActiveCustomers,
      dateVisitsAll,
      filteredDateVisits,
      upcomingRaw,
      recentRaw,
      windowVisits,
      areas,
      serviceTypes,
      technicians,
    ] = await Promise.all([
      customerRepo.countActive(),
      visitRepo.findMany({ date: selectedDate, limit: 500 }),
      visitRepo.findMany({
        date: selectedDate,
        search: params.search,
        status: params.status,
        area: params.area,
        serviceType: params.serviceType,
        technicianId: params.technicianId,
        limit: 500,
      }),
      visitRepo.findMany({
        fromDate: addDaysUTC(selectedDate, 1),
        toDate: upcomingEnd,
        limit: 25,
      }),
      visitRepo.recentActivity(8),
      prisma.serviceVisit.findMany({
        where: {
          scheduledDate: {
            gte: chartStart,
            lte: chartEnd,
          },
        },
        select: {
          scheduledDate: true,
          status: true,
        },
      }),
      siteRepo.distinctAreas(),
      visitRepo.distinctServiceTypes(),
      prisma.technician.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const completedForDate = dateVisitsAll.filter((v) => v.status === "COMPLETED").length;
    const cancelledForDate = dateVisitsAll.filter((v) => v.status === "CANCELLED").length;
    const pendingForDate = dateVisitsAll.filter((v) =>
      PENDING_VISIT_STATUSES.includes(v.status)
    ).length;

    const upcomingVisitsCount = await prisma.serviceVisit.count({
      where: {
        scheduledDate: { gt: selectedDate },
        status: { in: PENDING_VISIT_STATUSES },
      },
    });

    // Build 7-day chart around selectedDate
    const buckets = new Map<
      string,
      { completed: number; pending: number; cancelled: number; total: number }
    >();
    for (let offset = -3; offset <= 3; offset += 1) {
      const d = addDaysUTC(selectedDate, offset);
      buckets.set(formatDateISO(d), { completed: 0, pending: 0, cancelled: 0, total: 0 });
    }

    for (const v of windowVisits) {
      const key = formatDateISO(v.scheduledDate);
      const bucket = buckets.get(key);
      if (!bucket) continue;
      bucket.total += 1;
      if (v.status === "COMPLETED") bucket.completed += 1;
      else if (v.status === "CANCELLED") bucket.cancelled += 1;
      else bucket.pending += 1;
    }

    const chartSeries = Array.from(buckets.entries()).map(([iso, counts]) => {
      const d = parseDateOnly(iso);
      const label = new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        timeZone: "UTC",
      }).format(d);
      return {
        date: iso,
        label,
        ...counts,
      };
    });

    return {
      kpis: {
        selectedDate: selectedIso,
        totalActiveCustomers,
        scheduledForDate: dateVisitsAll.length,
        completedForDate,
        pendingForDate,
        cancelledForDate,
        upcomingVisitsCount,
      },
      schedule: filteredDateVisits.map(mapVisitRow),
      upcomingVisits: upcomingRaw.map(mapVisitRow),
      recentActivity: recentRaw.map((v) => ({
        id: v.id,
        customerName: v.customer.name,
        companyName: v.customer.companyName,
        siteName: v.site.siteName,
        serviceType: v.serviceType,
        status: v.status,
        scheduledDate: formatDateISO(v.scheduledDate),
        technicianName: v.assignments[0]?.technician.name ?? null,
        updatedAt: v.updatedAt.toISOString(),
      })),
      chartSeries,
      filterOptions: {
        areas,
        serviceTypes,
        technicians,
      },
    };
  },
};

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Loader2,
  Search,
  Users,
  XCircle,
} from "lucide-react";
import { formatDisplayDate, getTodayDateISO, getTomorrowDateISO } from "@/lib/date";
import { VISIT_STATUSES, VISIT_STATUS_LABELS } from "@/modules/services/constants";
import type { DashboardData, ScheduleVisitRow } from "@/types/domain";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScheduleChart } from "./schedule-chart";
import { VisitStatusBadge } from "./status-badge";
import type { VisitStatus } from "@prisma/client";

export function DashboardClient({ initialData }: { initialData: DashboardData }) {
  const router = useRouter();
  const [data, setData] = React.useState<DashboardData>(initialData);
  const [selectedDate, setSelectedDate] = React.useState(initialData.kpis.selectedDate);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("");
  const [areaFilter, setAreaFilter] = React.useState<string>("");
  const [serviceTypeFilter, setServiceTypeFilter] = React.useState<string>("");
  const [technicianFilter, setTechnicianFilter] = React.useState<string>("");
  const [loading, setLoading] = React.useState(false);
  const [actionVisitId, setActionVisitId] = React.useState<string | null>(null);

  const todayIso = getTodayDateISO();
  const tomorrowIso = getTomorrowDateISO(todayIso);

  const fetchDashboard = React.useCallback(
    async (opts: {
      date: string;
      search: string;
      status: string;
      area: string;
      serviceType: string;
      technicianId: string;
    }) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("date", opts.date);
        if (opts.search.trim()) params.set("search", opts.search.trim());
        if (opts.status) params.set("status", opts.status);
        if (opts.area) params.set("area", opts.area);
        if (opts.serviceType) params.set("serviceType", opts.serviceType);
        if (opts.technicianId) params.set("technicianId", opts.technicianId);

        const res = await fetch(`/api/dashboard?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (res.ok && json.success) {
          setData(json.data);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Refetch whenever date or filters change (debounced for search)
  const isFirstRender = React.useRef(true);
  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchDashboard({
        date: selectedDate,
        search,
        status: statusFilter,
        area: areaFilter,
        serviceType: serviceTypeFilter,
        technicianId: technicianFilter,
      });
    }, 220);
    return () => clearTimeout(timer);
  }, [
    selectedDate,
    search,
    statusFilter,
    areaFilter,
    serviceTypeFilter,
    technicianFilter,
    fetchDashboard,
  ]);

  function handleDateSelect(nextDate: string) {
    setSelectedDate(nextDate);
    router.replace(`/?date=${encodeURIComponent(nextDate)}`, { scroll: false });
  }

  async function handleQuickAssign(visitId: string, technicianId: string) {
    if (!technicianId) return;
    setActionVisitId(visitId);
    try {
      const res = await fetch(`/api/visits/${visitId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ technicianId }),
      });
      if (res.ok) {
        await fetchDashboard({
          date: selectedDate,
          search,
          status: statusFilter,
          area: areaFilter,
          serviceType: serviceTypeFilter,
          technicianId: technicianFilter,
        });
      }
    } finally {
      setActionVisitId(null);
    }
  }

  async function handleQuickStatus(visit: ScheduleVisitRow, nextStatus: VisitStatus) {
    setActionVisitId(visit.id);
    try {
      const res = await fetch(`/api/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await fetchDashboard({
          date: selectedDate,
          search,
          status: statusFilter,
          area: areaFilter,
          serviceType: serviceTypeFilter,
          technicianId: technicianFilter,
        });
      }
    } finally {
      setActionVisitId(null);
    }
  }

  const dateLabel =
    selectedDate === todayIso
      ? "Today"
      : selectedDate === tomorrowIso
        ? "Tomorrow"
        : formatDisplayDate(selectedDate);

  return (
    <div className="space-y-6">
      {/* Header + Date Selector */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Operations Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Showing live PostgreSQL operations for{" "}
            <span className="font-medium text-slate-800">
              {dateLabel} ({formatDisplayDate(selectedDate)})
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <Button
              type="button"
              size="sm"
              variant={selectedDate === todayIso ? "default" : "ghost"}
              onClick={() => handleDateSelect(todayIso)}
            >
              Today
            </Button>
            <Button
              type="button"
              size="sm"
              variant={selectedDate === tomorrowIso ? "default" : "ghost"}
              onClick={() => handleDateSelect(tomorrowIso)}
            >
              Tomorrow
            </Button>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1">
            <Calendar className="size-4 text-slate-400" />
            <input
              type="date"
              aria-label="Custom schedule date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) handleDateSelect(e.target.value);
              }}
              className="text-sm text-slate-700 outline-none bg-transparent"
            />
          </div>

          <Button variant="outline" size="sm" render={<Link href="/schedule/import" />}>
            <FileSpreadsheet className="size-4" />
            Import Excel
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard
          title="Active Customers"
          value={data.kpis.totalActiveCustomers}
          icon={<Users className="size-4 text-slate-600" />}
        />
        <KpiCard
          title={selectedDate === todayIso ? "Today's Scheduled" : "Scheduled Visits"}
          value={data.kpis.scheduledForDate}
          icon={<Calendar className="size-4 text-blue-600" />}
        />
        <KpiCard
          title="Completed Visits"
          value={data.kpis.completedForDate}
          icon={<CheckCircle2 className="size-4 text-emerald-600" />}
        />
        <KpiCard
          title="Pending Visits"
          value={data.kpis.pendingForDate}
          icon={<Clock className="size-4 text-amber-600" />}
        />
        <KpiCard
          title="Cancelled Visits"
          value={data.kpis.cancelledForDate}
          icon={<XCircle className="size-4 text-rose-600" />}
        />
        <KpiCard
          title="Upcoming Visits"
          value={data.kpis.upcomingVisitsCount}
          icon={<CalendarClock className="size-4 text-indigo-600" />}
        />
      </div>

      {/* Schedule Table Card */}
      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                Service Schedule — {formatDisplayDate(selectedDate)}
              </CardTitle>
              <CardDescription>
                {data.schedule.length} service visit{data.schedule.length === 1 ? "" : "s"} matching
                current filters
              </CardDescription>
            </div>
            {loading && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Loader2 className="size-3.5 animate-spin" />
                Updating from database...
              </div>
            )}
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-1">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" />
              <Input
                placeholder="Search customer, address, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 bg-white"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-slate-400"
            >
              <option value="">All statuses</option>
              {VISIT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {VISIT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-slate-400"
            >
              <option value="">All areas</option>
              {data.filterOptions.areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by service type"
              value={serviceTypeFilter}
              onChange={(e) => setServiceTypeFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-slate-400"
            >
              <option value="">All service types</option>
              {data.filterOptions.serviceTypes.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by technician"
              value={technicianFilter}
              onChange={(e) => setTechnicianFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-slate-400"
            >
              <option value="">All technicians</option>
              <option value="UNASSIGNED">Unassigned only</option>
              {data.filterOptions.technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {data.schedule.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <CalendarClock className="size-9 text-slate-300" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-700">
                  No service visits scheduled for {formatDisplayDate(selectedDate)}
                </p>
                <p className="text-xs text-slate-500">
                  Import the December schedule spreadsheet or create visits from Customers &
                  Schedule.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" render={<Link href="/schedule/import" />}>
                  Import Excel Schedule
                </Button>
                <Button size="sm" render={<Link href="/schedule" />}>
                  Open Service Schedule
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead>Customer</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Site / Property</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead>Service Type</TableHead>
                    <TableHead>Scheduled Date</TableHead>
                    <TableHead>Technician</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.schedule.map((row) => {
                    const busy = actionVisitId === row.id;
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">
                          <Link
                            href={`/customers/${row.customerId}`}
                            className="text-slate-900 hover:underline"
                          >
                            {row.customerName}
                          </Link>
                        </TableCell>
                        <TableCell className="text-slate-600">
                          {row.companyName || "—"}
                        </TableCell>
                        <TableCell className="text-slate-700">{row.siteName}</TableCell>
                        <TableCell className="text-slate-600 whitespace-nowrap">
                          {row.contactNumber || "—"}
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate text-slate-600" title={row.address}>
                          {row.address}
                        </TableCell>
                        <TableCell className="text-slate-600">{row.area || "—"}</TableCell>
                        <TableCell className="font-medium text-slate-700">
                          {row.serviceType}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-slate-600">
                          <div>{formatDisplayDate(row.scheduledDate)}</div>
                          {row.originalScheduledDate !== row.scheduledDate && (
                            <div className="text-[11px] text-amber-700">
                              Orig: {formatDisplayDate(row.originalScheduledDate)}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {row.status === "COMPLETED" || row.status === "CANCELLED" ? (
                            <span className="text-xs text-slate-600">
                              {row.assignedTechnicianName || "Unassigned"}
                            </span>
                          ) : (
                            <select
                              aria-label={`Assign technician for ${row.customerName}`}
                              disabled={busy}
                              value={row.assignedTechnicianId ?? ""}
                              onChange={(e) => handleQuickAssign(row.id, e.target.value)}
                              className="h-7 max-w-[150px] rounded border border-slate-200 bg-white px-2 text-xs text-slate-700"
                            >
                              <option value="">Unassigned</option>
                              {data.filterOptions.technicians.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <VisitStatusBadge status={row.status} />
                            {row.status !== "COMPLETED" && row.status !== "CANCELLED" && (
                              <select
                                aria-label={`Update status for ${row.customerName}`}
                                disabled={busy}
                                value={row.status}
                                onChange={(e) =>
                                  handleQuickStatus(row, e.target.value as VisitStatus)
                                }
                                className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs text-slate-600"
                              >
                                {VISIT_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {VISIT_STATUS_LABELS[s]}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Grid: Chart + Recent Activity & Upcoming */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-slate-200 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">7-Day Schedule Volume</CardTitle>
            <CardDescription>
              Service visits around {formatDisplayDate(selectedDate)} grouped by outcome
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScheduleChart data={data.chartSeries} />
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">Recent Service Activity</CardTitle>
            <CardDescription>Latest visit updates recorded in PostgreSQL</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No recent service activity yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.recentActivity.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-none last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {item.customerName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {item.serviceType} · {item.siteName}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatDisplayDate(item.scheduledDate)}
                        {item.technicianName ? ` · ${item.technicianName}` : ""}
                      </p>
                    </div>
                    <VisitStatusBadge status={item.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <Card className="border-slate-200">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">{title}</span>
          {icon}
        </div>
        <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          {value}
        </div>
      </CardContent>
    </Card>
  );
}

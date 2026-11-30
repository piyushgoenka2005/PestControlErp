"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Calendar as CalendarIcon,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Forward,
  LayoutList,
  Loader2,
  Plus,
  Search,
} from "lucide-react";
import { cn } from "cn";
import {
  formatDisplayDate,
  formatMonthYearLabel,
  getMonthGridRange,
  getTodayDateISO,
  getTomorrowDateISO,
  shiftYearMonth,
} from "@/lib/date";
import {
  COMMON_PEST_SERVICE_TYPES,
  VISIT_PRIORITIES,
  VISIT_PRIORITY_LABELS,
  VISIT_STATUSES,
  VISIT_STATUS_LABELS,
} from "@/modules/services/constants";
import { createVisitSchema, type CreateVisitInput } from "@/server/validations/visit";
import { VisitStatusBadge } from "@/components/dashboard/status-badge";
import { ScheduleCalendar } from "@/components/schedule/schedule-calendar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { VisitPriority, VisitStatus } from "@prisma/client";

export interface ScheduleVisitItem {
  id: string;
  customerId: string;
  customerName: string;
  companyName: string | null;
  phone: string | null;
  siteName: string;
  address: string;
  area: string | null;
  serviceType: string;
  scheduledDate: string;
  originalScheduledDate: string;
  status: VisitStatus;
  priority: VisitPriority;
  technicianId: string | null;
  technicianName: string | null;
  carriedForwardFromVisitId: string | null;
}

export interface CustomerWithSitesOption {
  id: string;
  name: string;
  companyName: string | null;
  sites: { id: string; siteName: string; area: string | null }[];
}

export function ScheduleClient({
  initialMonth,
  initialVisits,
  customers,
  technicians,
}: {
  initialMonth: string;
  initialVisits: ScheduleVisitItem[];
  customers: CustomerWithSitesOption[];
  technicians: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [visits, setVisits] = React.useState(initialVisits);
  const [viewMode, setViewMode] = React.useState<"calendar" | "list">("calendar");
  const [activeMonth, setActiveMonth] = React.useState(initialMonth);
  const [selectedDayISO, setSelectedDayISO] = React.useState<string | null>(null);

  const [visibleStatuses, setVisibleStatuses] = React.useState<
    Record<VisitStatus, boolean>
  >({
    SCHEDULED: true,
    ASSIGNED: true,
    IN_PROGRESS: true,
    COMPLETED: true,
    INCOMPLETE: true,
    CANCELLED: true,
  });

  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);

  const [carryTarget, setCarryTarget] = React.useState<ScheduleVisitItem | null>(null);
  const [carryDate, setCarryDate] = React.useState(getTomorrowDateISO());
  const [carryTechId, setCarryTechId] = React.useState("");
  const [carryNotes, setCarryNotes] = React.useState("");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const form = useForm({
    resolver: zodResolver(createVisitSchema),
    defaultValues: {
      customerId: customers[0]?.id ?? "",
      siteId: customers[0]?.sites[0]?.id ?? "",
      serviceType: COMMON_PEST_SERVICE_TYPES[0],
      scheduledDate: getTodayDateISO(),
      priority: "NORMAL" as VisitPriority,
      technicianId: "",
      adminNotes: "",
    },
  });

  const watchedCustomerId = useWatch({
    control: form.control,
    name: "customerId",
  });
  const selectedCustomer = customers.find((c) => c.id === watchedCustomerId);

  React.useEffect(() => {
    if (selectedCustomer?.sites[0]) {
      form.setValue("siteId", selectedCustomer.sites[0].id);
    } else {
      form.setValue("siteId", "");
    }
  }, [watchedCustomerId, selectedCustomer, form]);

  const fetchVisits = React.useCallback(
    async (opts: { from: string; to: string; status: string; q: string }) => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        if (opts.from) sp.set("fromDate", opts.from);
        if (opts.to) sp.set("toDate", opts.to);
        if (opts.status) sp.set("status", opts.status);
        if (opts.q.trim()) sp.set("search", opts.q.trim());
        sp.set("limit", "2000");

        const res = await fetch(`/api/visits?${sp.toString()}`, { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.success) {
          const rows = json.data as {
            id: string;
            serviceType: string;
            scheduledDate: string;
            originalScheduledDate: string;
            status: VisitStatus;
            priority: VisitPriority;
            carriedForwardFromVisitId: string | null;
            customer: { id: string; name: string; companyName: string | null; phone: string | null };
            site: { siteName: string; address: string; area: string | null };
            assignments: { technician: { id: string; name: string } }[];
          }[];
          setVisits(
            rows.map((v) => ({
              id: v.id,
              customerId: v.customer.id,
              customerName: v.customer.name,
              companyName: v.customer.companyName,
              phone: v.customer.phone,
              siteName: v.site.siteName,
              address: v.site.address,
              area: v.site.area,
              serviceType: v.serviceType,
              scheduledDate: v.scheduledDate.slice(0, 10),
              originalScheduledDate: v.originalScheduledDate.slice(0, 10),
              status: v.status,
              priority: v.priority,
              technicianId: v.assignments[0]?.technician.id ?? null,
              technicianName: v.assignments[0]?.technician.name ?? null,
              carriedForwardFromVisitId: v.carriedForwardFromVisitId,
            }))
          );
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getActiveDateRange = React.useCallback(() => {
    if (viewMode === "calendar") {
      const { gridStartISO, gridEndISO } = getMonthGridRange(activeMonth);
      return { from: gridStartISO, to: gridEndISO };
    }
    if (fromDate || toDate) {
      return { from: fromDate, to: toDate };
    }
    const { monthStartISO, monthEndISO } = getMonthGridRange(activeMonth);
    return { from: monthStartISO, to: monthEndISO };
  }, [viewMode, activeMonth, fromDate, toDate]);

  const refreshCurrentView = React.useCallback(async () => {
    const range = getActiveDateRange();
    await fetchVisits({
      from: range.from,
      to: range.to,
      status: statusFilter,
      q: search,
    });
  }, [fetchVisits, getActiveDateRange, statusFilter, search]);

  const firstRun = React.useRef(true);
  React.useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void refreshCurrentView();
    }, 200);
    return () => clearTimeout(timer);
  }, [refreshCurrentView]);

  function handleOpenCreateForDate(dateISO?: string) {
    setCreateError(null);
    form.setValue("scheduledDate", dateISO ?? getTodayDateISO());
    setCreateOpen(true);
  }

  async function onCreateVisit(values: CreateVisitInput) {
    setCreateError(null);
    const res = await fetch("/api/visits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setCreateError(json?.error?.message ?? "Failed to schedule visit");
      return;
    }
    setCreateOpen(false);
    await refreshCurrentView();
    router.refresh();
  }

  async function handleAssign(visitId: string, technicianId: string) {
    if (!technicianId) return;
    setBusyId(visitId);
    try {
      await fetch(`/api/visits/${visitId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ technicianId }),
      });
      await refreshCurrentView();
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatusChange(visitId: string, status: VisitStatus) {
    setBusyId(visitId);
    try {
      await fetch(`/api/visits/${visitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await refreshCurrentView();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCarryForwardSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!carryTarget) return;
    setBusyId(carryTarget.id);
    try {
      const res = await fetch(`/api/visits/${carryTarget.id}/carry-forward`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newScheduledDate: carryDate,
          technicianId: carryTechId || undefined,
          notes: carryNotes || undefined,
        }),
      });
      if (res.ok) {
        setCarryTarget(null);
        setCarryNotes("");
        await refreshCurrentView();
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  const filteredVisits = React.useMemo(
    () =>
      visits.filter((v) =>
        viewMode === "calendar" ? visibleStatuses[v.status] : true
      ),
    [visits, viewMode, visibleStatuses]
  );

  const selectedDayVisits = React.useMemo(() => {
    if (!selectedDayISO) return [];
    return filteredVisits.filter((v) => v.scheduledDate === selectedDayISO);
  }, [filteredVisits, selectedDayISO]);

  function handleToggleStatus(status: VisitStatus) {
    setVisibleStatuses((prev) => ({ ...prev, [status]: !prev[status] }));
  }

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Service Schedule
          </h1>
          <p className="text-sm text-slate-500">
            Google Calendar–style monthly dispatch view. Hover any day for visit
            counts, or click a day to assign and manage visits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Calendar / List Switcher */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
                viewMode === "calendar"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <CalendarIcon className="size-3.5" />
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
                viewMode === "list"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <LayoutList className="size-3.5" />
              List
            </button>
          </div>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger
              render={
                <Button
                  disabled={customers.length === 0}
                  onClick={() => handleOpenCreateForDate(selectedDayISO ?? undefined)}
                />
              }
            >
              <Plus className="size-4" />
              Schedule Visit
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Schedule Service Visit</DialogTitle>
                <DialogDescription>
                  Create a visit for a customer site and optionally assign a technician.
                </DialogDescription>
              </DialogHeader>
              {createError && (
                <Alert variant="destructive">
                  <AlertDescription>{createError}</AlertDescription>
                </Alert>
              )}
              <form
                onSubmit={form.handleSubmit((v) => onCreateVisit(v as CreateVisitInput))}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label>Customer *</Label>
                  <select
                    {...form.register("customerId")}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.companyName ? ` (${c.companyName})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label>Site *</Label>
                  <select
                    {...form.register("siteId")}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    {(selectedCustomer?.sites ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.siteName}
                        {s.area ? ` — ${s.area}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Service Type *</Label>
                    <Input
                      list="service-type-suggestions"
                      {...form.register("serviceType")}
                    />
                    <datalist id="service-type-suggestions">
                      {COMMON_PEST_SERVICE_TYPES.map((st) => (
                        <option key={st} value={st} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-1">
                    <Label>Scheduled Date *</Label>
                    <Input type="date" {...form.register("scheduledDate")} />
                  </div>

                  <div className="space-y-1">
                    <Label>Assign Technician (optional)</Label>
                    <select
                      {...form.register("technicianId")}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                    >
                      <option value="">Unassigned</option>
                      {technicians.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label>Priority</Label>
                    <select
                      {...form.register("priority")}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                    >
                      {VISIT_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {VISIT_PRIORITY_LABELS[p]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label>Admin Notes</Label>
                  <Textarea rows={2} {...form.register("adminNotes")} />
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
                    Create Visit
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Google Calendar Top Toolbar */}
      <Card className="border-slate-200">
        <CardHeader className="py-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: Today, <, >, Month Title */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveMonth(getTodayDateISO().slice(0, 7))}
              >
                Today
              </Button>
              <div className="flex items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Previous month"
                  onClick={() => setActiveMonth((m) => shiftYearMonth(m, -1))}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Next month"
                  onClick={() => setActiveMonth((m) => shiftYearMonth(m, 1))}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
              <h2 className="text-lg font-semibold text-slate-900">
                {formatMonthYearLabel(activeMonth)}
              </h2>
              {loading && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Loader2 className="size-3.5 animate-spin" />
                  Loading...
                </span>
              )}
            </div>

            {/* Right: Search, List Dates & Status Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" />
                <Input
                  placeholder="Search customer, area, service..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 pl-8 text-sm"
                />
              </div>

              {viewMode === "list" && (
                <>
                  <Input
                    type="date"
                    aria-label="From date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="h-8 w-36 text-xs"
                  />
                  <Input
                    type="date"
                    aria-label="To date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="h-8 w-36 text-xs"
                  />
                </>
              )}

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="">All statuses</option>
                {VISIT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {VISIT_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Main Content: Calendar View or List View */}
      {viewMode === "calendar" ? (
        <ScheduleCalendar
          activeMonth={activeMonth}
          visits={filteredVisits}
          visibleStatuses={visibleStatuses}
          onToggleStatus={handleToggleStatus}
          onSelectMonth={setActiveMonth}
          onSelectDay={(dayISO) => setSelectedDayISO(dayISO)}
        />
      ) : (
        <Card className="border-slate-200">
          <CardContent className="p-0">
            {filteredVisits.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <CalendarClock className="size-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-700">No service visits found</p>
                <p className="text-xs text-slate-500">
                  Adjust filters or schedule a new visit above.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead>Scheduled Date</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Site & Area</TableHead>
                      <TableHead>Service Type</TableHead>
                      <TableHead>Technician</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredVisits.map((v) => {
                      const busy = busyId === v.id;
                      const terminal = v.status === "COMPLETED" || v.status === "CANCELLED";
                      return (
                        <TableRow key={v.id}>
                          <TableCell className="whitespace-nowrap">
                            <div className="font-medium text-slate-900">
                              {formatDisplayDate(v.scheduledDate)}
                            </div>
                            {v.originalScheduledDate !== v.scheduledDate && (
                              <div className="text-[11px] text-amber-700">
                                Orig: {formatDisplayDate(v.originalScheduledDate)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[200px]">
                            <Link
                              href={`/customers/${v.customerId}`}
                              className="block truncate font-medium text-slate-900 hover:underline"
                              title={v.customerName}
                            >
                              {v.customerName}
                            </Link>
                            {v.companyName && (
                              <div className="truncate text-xs text-slate-500">
                                {v.companyName}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[210px]">
                            <div className="truncate text-slate-800" title={v.siteName}>
                              {v.siteName}
                            </div>
                            <div className="truncate text-xs text-slate-500">
                              {v.area ? `${v.area} · ` : ""}
                              {v.address}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[140px] truncate font-medium text-slate-700">
                            {v.serviceType}
                          </TableCell>
                          <TableCell>
                            {terminal ? (
                              <span className="text-xs text-slate-600">
                                {v.technicianName || "Unassigned"}
                              </span>
                            ) : (
                              <select
                                disabled={busy}
                                value={v.technicianId ?? ""}
                                onChange={(e) => handleAssign(v.id, e.target.value)}
                                className="h-7 max-w-[140px] rounded border border-slate-200 bg-white px-2 text-xs"
                              >
                                <option value="">Unassigned</option>
                                {technicians.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <VisitStatusBadge status={v.status} />
                              {!terminal && (
                                <select
                                  disabled={busy}
                                  value={v.status}
                                  onChange={(e) =>
                                    handleStatusChange(v.id, e.target.value as VisitStatus)
                                  }
                                  className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs"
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
                          <TableCell className="text-right">
                            {!terminal && (
                              <Button
                                size="xs"
                                variant="outline"
                                disabled={busy}
                                onClick={() => {
                                  setCarryTarget(v);
                                  setCarryTechId(v.technicianId ?? "");
                                }}
                                title="Carry forward incomplete visit while preserving original date"
                              >
                                <Forward className="size-3.5" />
                                Carry Forward
                              </Button>
                            )}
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
      )}

      {/* Day Visits Management Dialog (opens on day click) */}
      <Dialog
        open={Boolean(selectedDayISO)}
        onOpenChange={(o) => !o && setSelectedDayISO(null)}
      >
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col">
          <DialogHeader className="flex flex-row items-start justify-between gap-4 pr-6">
            <div>
              <DialogTitle>
                {selectedDayISO ? formatDisplayDate(selectedDayISO) : "Day Schedule"}
              </DialogTitle>
              <DialogDescription>
                {selectedDayVisits.length}{" "}
                {selectedDayVisits.length === 1 ? "visit" : "visits"} scheduled for
                this date. Assign technicians, update status, or carry forward.
              </DialogDescription>
            </div>
            {selectedDayISO && (
              <Button
                size="sm"
                onClick={() => handleOpenCreateForDate(selectedDayISO)}
                disabled={customers.length === 0}
              >
                <Plus className="size-3.5" />
                Add Visit
              </Button>
            )}
          </DialogHeader>

          <div className="mt-2 flex-1 overflow-y-auto rounded-lg border border-slate-200">
            {selectedDayVisits.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <CalendarClock className="size-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-700">
                  No visits scheduled on this date
                </p>
                {selectedDayISO && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenCreateForDate(selectedDayISO)}
                  >
                    <Plus className="size-3.5" />
                    Schedule Visit for {formatDisplayDate(selectedDayISO)}
                  </Button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedDayVisits.map((v) => {
                  const busy = busyId === v.id;
                  const terminal = v.status === "COMPLETED" || v.status === "CANCELLED";
                  return (
                    <div
                      key={v.id}
                      className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/customers/${v.customerId}`}
                            className="text-sm font-semibold text-slate-900 hover:underline"
                          >
                            {v.customerName}
                          </Link>
                          <VisitStatusBadge status={v.status} />
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                            {v.serviceType}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {v.siteName}
                          {v.area ? ` · ${v.area}` : ""} — {v.address}
                        </p>
                        {v.originalScheduledDate !== v.scheduledDate && (
                          <p className="text-[11px] text-amber-700">
                            Carried forward from {formatDisplayDate(v.originalScheduledDate)}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!terminal ? (
                          <>
                            <select
                              disabled={busy}
                              value={v.technicianId ?? ""}
                              onChange={(e) => handleAssign(v.id, e.target.value)}
                              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                            >
                              <option value="">Unassigned</option>
                              {technicians.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                            <select
                              disabled={busy}
                              value={v.status}
                              onChange={(e) =>
                                handleStatusChange(v.id, e.target.value as VisitStatus)
                              }
                              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                            >
                              {VISIT_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {VISIT_STATUS_LABELS[s]}
                                </option>
                              ))}
                            </select>
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={busy}
                              onClick={() => {
                                setCarryTarget(v);
                                setCarryTechId(v.technicianId ?? "");
                              }}
                            >
                              <Forward className="size-3.5" />
                              Carry Forward
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-500">
                            Technician: {v.technicianName || "Unassigned"}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedDayISO(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Carry Forward Dialog */}
      <Dialog open={Boolean(carryTarget)} onOpenChange={(o) => !o && setCarryTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Carry Forward Service Visit</DialogTitle>
            <DialogDescription>
              Creates a linked follow-up visit while preserving this visit record and its original
              scheduled date ({carryTarget ? formatDisplayDate(carryTarget.originalScheduledDate) : ""}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCarryForwardSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label>New Scheduled Date *</Label>
              <Input
                type="date"
                required
                value={carryDate}
                onChange={(e) => setCarryDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Technician</Label>
              <select
                value={carryTechId}
                onChange={(e) => setCarryTechId(e.target.value)}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="">Unassigned</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Carry-Forward Notes</Label>
              <Textarea
                rows={2}
                value={carryNotes}
                onChange={(e) => setCarryNotes(e.target.value)}
                placeholder="Reason for carry forward..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCarryTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busyId !== null}>
                Confirm Carry Forward
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

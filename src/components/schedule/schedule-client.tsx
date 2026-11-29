"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarClock,
  FileSpreadsheet,
  Forward,
  Loader2,
  Plus,
  Search,
} from "lucide-react";
import { formatDisplayDate, getTodayDateISO, getTomorrowDateISO } from "@/lib/date";
import {
  COMMON_PEST_SERVICE_TYPES,
  VISIT_PRIORITIES,
  VISIT_PRIORITY_LABELS,
  VISIT_STATUSES,
  VISIT_STATUS_LABELS,
} from "@/modules/services/constants";
import { createVisitSchema, type CreateVisitInput } from "@/server/validations/visit";
import { VisitStatusBadge } from "@/components/dashboard/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  initialVisits,
  customers,
  technicians,
}: {
  initialVisits: ScheduleVisitItem[];
  customers: CustomerWithSitesOption[];
  technicians: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [visits, setVisits] = React.useState(initialVisits);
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

  const watchedCustomerId = form.watch("customerId");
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

  const firstRun = React.useRef(true);
  React.useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchVisits({ from: fromDate, to: toDate, status: statusFilter, q: search });
    }, 220);
    return () => clearTimeout(timer);
  }, [fromDate, toDate, statusFilter, search, fetchVisits]);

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
    await fetchVisits({ from: fromDate, to: toDate, status: statusFilter, q: search });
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
      await fetchVisits({ from: fromDate, to: toDate, status: statusFilter, q: search });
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
      await fetchVisits({ from: fromDate, to: toDate, status: statusFilter, q: search });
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
        await fetchVisits({ from: fromDate, to: toDate, status: statusFilter, q: search });
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Service Schedule
          </h1>
          <p className="text-sm text-slate-500">
            Manage daily and upcoming visits, technician assignments, and incomplete visit
            carry-forwards.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" render={<Link href="/schedule/import" />}>
            <FileSpreadsheet className="size-4" />
            Excel Import
          </Button>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger render={<Button disabled={customers.length === 0} />}>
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

      {/* Filters */}
      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle className="text-base">Scheduled & Historical Visits</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" />
                <Input
                  placeholder="Search customer, area, service..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
              </div>
              <Input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-36"
              />
              <Input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-36"
              />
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

        <CardContent className="p-0">
          {loading && (
            <div className="px-4 py-2 text-xs text-slate-500 flex items-center gap-1.5">
              <Loader2 className="size-3.5 animate-spin" /> Refreshing schedule...
            </div>
          )}

          {visits.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <CalendarClock className="size-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">No service visits found</p>
              <p className="text-xs text-slate-500">
                Adjust filters or import your December schedule spreadsheet.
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
                  {visits.map((v) => {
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
                        <TableCell>
                          <Link
                            href={`/customers/${v.customerId}`}
                            className="font-medium text-slate-900 hover:underline"
                          >
                            {v.customerName}
                          </Link>
                          {v.companyName && (
                            <div className="text-xs text-slate-500">{v.companyName}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="text-slate-800">{v.siteName}</div>
                          <div className="text-xs text-slate-500 truncate max-w-[220px]">
                            {v.area ? `${v.area} · ` : ""}
                            {v.address}
                          </div>
                        </TableCell>
                        <TableCell className="font-medium text-slate-700">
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
                              className="h-7 max-w-[150px] rounded border border-slate-200 bg-white px-2 text-xs"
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

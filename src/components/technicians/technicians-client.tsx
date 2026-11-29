"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { Loader2, Pencil, Plus, Wrench } from "lucide-react";
import { getTodayDateISO } from "@/lib/date";
import {
  TECHNICIAN_AVAILABILITIES,
  TECHNICIAN_AVAILABILITY_COLORS,
  TECHNICIAN_AVAILABILITY_LABELS,
} from "@/modules/technicians/constants";
import {
  createTechnicianSchema,
  type CreateTechnicianInput,
} from "@/server/validations/technician";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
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
import type { TechnicianAvailability, VisitStatus } from "@prisma/client";

export interface TechnicianListItem {
  id: string;
  employeeCode: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  specialization: string | null;
  baseArea: string | null;
  availabilityStatus: TechnicianAvailability;
  isActive: boolean;
  assignments: {
    visit: {
      id: string;
      status: VisitStatus;
      serviceType: string;
      customer: { name: string };
    };
  }[];
}

export function TechniciansClient({
  initialTechnicians,
  initialDate,
}: {
  initialTechnicians: TechnicianListItem[];
  initialDate: string;
}) {
  const router = useRouter();
  const [technicians, setTechnicians] = React.useState(initialTechnicians);
  const [dateFilter, setDateFilter] = React.useState(initialDate);
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [editTarget, setEditTarget] = React.useState<TechnicianListItem | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editPhone, setEditPhone] = React.useState("");
  const [editArea, setEditArea] = React.useState("");
  const [editSpec, setEditSpec] = React.useState("");
  const [editStatus, setEditStatus] = React.useState<TechnicianAvailability>("AVAILABLE");
  const [editError, setEditError] = React.useState<string | null>(null);

  const form = useForm({
    resolver: zodResolver(createTechnicianSchema),
    defaultValues: {
      employeeCode: "",
      name: "",
      phone: "",
      email: "",
      specialization: "",
      baseArea: "",
      availabilityStatus: "AVAILABLE" as TechnicianAvailability,
      isActive: true,
    },
  });

  async function refresh(dateStr: string) {
    const res = await fetch(`/api/technicians?date=${encodeURIComponent(dateStr)}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setTechnicians(json.data);
    }
  }

  async function onSubmit(values: CreateTechnicianInput) {
    setError(null);
    const res = await fetch("/api/technicians", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json?.error?.message ?? "Failed to create technician");
      return;
    }
    setOpen(false);
    form.reset();
    await refresh(dateFilter);
    router.refresh();
  }

  async function updateAvailability(id: string, availabilityStatus: TechnicianAvailability) {
    setBusyId(id);
    try {
      await fetch(`/api/technicians/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilityStatus }),
      });
      await refresh(dateFilter);
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(tech: TechnicianListItem) {
    setEditError(null);
    setEditTarget(tech);
    setEditName(tech.name);
    setEditPhone(tech.phone ?? "");
    setEditArea(tech.baseArea ?? "");
    setEditSpec(tech.specialization ?? "");
    setEditStatus(tech.availabilityStatus);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setEditError(null);
    setBusyId(editTarget.id);
    try {
      const res = await fetch(`/api/technicians/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          ...(editPhone.trim() ? { phone: editPhone.trim() } : {}),
          baseArea: editArea.trim(),
          specialization: editSpec.trim(),
          availabilityStatus: editStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setEditError(json?.error?.message ?? "Failed to update technician");
        return;
      }
      setEditTarget(null);
      await refresh(dateFilter);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Technicians</h1>
          <p className="text-sm text-slate-500">
            Field technician roster, editable profiles, availability status, and daily assignment
            workload.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="Workload date"
            value={dateFilter}
            onChange={(e) => {
              if (e.target.value) {
                setDateFilter(e.target.value);
                void refresh(e.target.value);
              }
            }}
            className="w-40 bg-white"
          />

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              <Plus className="size-4" />
              Add Technician
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>New Technician</DialogTitle>
              </DialogHeader>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <form
                onSubmit={form.handleSubmit((v) => onSubmit(v as CreateTechnicianInput))}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Name *</Label>
                    <Input {...form.register("name")} placeholder="e.g. Suresh Kumar" />
                  </div>
                  <div className="space-y-1">
                    <Label>Phone *</Label>
                    <Input {...form.register("phone")} placeholder="+91 98..." />
                  </div>
                  <div className="space-y-1">
                    <Label>Employee Code</Label>
                    <Input {...form.register("employeeCode")} placeholder="TECH-01" />
                  </div>
                  <div className="space-y-1">
                    <Label>Base Area / Zone</Label>
                    <Input {...form.register("baseArea")} placeholder="e.g. South Zone" />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Specialization</Label>
                    <Input
                      {...form.register("specialization")}
                      placeholder="e.g. Termite & Rodent Control"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Availability</Label>
                    <select
                      {...form.register("availabilityStatus")}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                    >
                      {TECHNICIAN_AVAILABILITIES.map((a) => (
                        <option key={a} value={a}>
                          {TECHNICIAN_AVAILABILITY_LABELS[a]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
                    Save Technician
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-base">
            Technician Roster & Assignments ({dateFilter || getTodayDateISO()})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {technicians.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <Wrench className="size-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">No technicians added yet</p>
              <p className="text-xs text-slate-500">
                Add technicians manually or import a schedule sheet with assigned technician names.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Technician</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Base Area</TableHead>
                    <TableHead>Specialization</TableHead>
                    <TableHead>Assigned Visits</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead>Availability</TableHead>
                    <TableHead className="text-right">Edit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {technicians.map((t) => {
                    const completed = t.assignments.filter(
                      (a) => a.visit.status === "COMPLETED"
                    ).length;
                    return (
                      <TableRow key={t.id}>
                        <TableCell>
                          <div className="font-medium text-slate-900">{t.name}</div>
                          {t.employeeCode && (
                            <div className="text-xs text-slate-500">{t.employeeCode}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-slate-600">
                          {t.phone || "Not on file"}
                        </TableCell>
                        <TableCell className="text-slate-600">{t.baseArea || "—"}</TableCell>
                        <TableCell className="text-slate-600">
                          {t.specialization || "—"}
                        </TableCell>
                        <TableCell className="font-medium text-slate-800">
                          {t.assignments.length}
                        </TableCell>
                        <TableCell className="text-emerald-700 font-medium">
                          {completed}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
                                TECHNICIAN_AVAILABILITY_COLORS[t.availabilityStatus]
                              )}
                            >
                              {TECHNICIAN_AVAILABILITY_LABELS[t.availabilityStatus]}
                            </span>
                            <select
                              disabled={busyId === t.id}
                              value={t.availabilityStatus}
                              onChange={(e) =>
                                updateAvailability(
                                  t.id,
                                  e.target.value as TechnicianAvailability
                                )
                              }
                              className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs"
                            >
                              {TECHNICIAN_AVAILABILITIES.map((a) => (
                                <option key={a} value={a}>
                                  {TECHNICIAN_AVAILABILITY_LABELS[a]}
                                </option>
                              ))}
                            </select>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="xs" variant="outline" onClick={() => startEdit(t)}>
                            <Pencil className="size-3.5" />
                            Edit
                          </Button>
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

      {/* Edit Technician Dialog */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Technician</DialogTitle>
          </DialogHeader>
          {editError && (
            <Alert variant="destructive">
              <AlertDescription>{editError}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input required value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Optional (min 6 digits if provided)"
              />
            </div>
            <div className="space-y-1">
              <Label>Base Area / Zone</Label>
              <Input value={editArea} onChange={(e) => setEditArea(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Specialization</Label>
              <Input value={editSpec} onChange={(e) => setEditSpec(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Availability</Label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as TechnicianAvailability)}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                {TECHNICIAN_AVAILABILITIES.map((a) => (
                  <option key={a} value={a}>
                    {TECHNICIAN_AVAILABILITY_LABELS[a]}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busyId !== null}>
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

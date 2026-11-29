"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Bell, Building2, Loader2, MapPin, Plus } from "lucide-react";
import { formatDisplayDate } from "@/lib/date";
import { CUSTOMER_TYPE_LABELS } from "@/modules/customers/constants";
import { CONTRACT_STATUS_LABELS } from "@/modules/contracts/constants";
import { PROPERTY_TYPE_LABELS, PROPERTY_TYPES } from "@/modules/sites/constants";
import { createSiteSchema, type CreateSiteInput } from "@/server/validations/site";
import { VisitStatusBadge } from "@/components/dashboard/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { ContractStatus, CustomerType, PropertyType, VisitStatus } from "@prisma/client";

export interface CustomerDetailData {
  id: string;
  customerCode: string | null;
  type: CustomerType;
  name: string;
  companyName: string | null;
  phone: string | null;
  alternatePhone: string | null;
  email: string | null;
  billingAddress: string | null;
  isGstRegistered: boolean;
  gstin: string | null;
  notes: string | null;
  isActive: boolean;
  reminderEnabled: boolean;
  reminderHoursBefore: number;
  sites: {
    id: string;
    siteName: string;
    address: string;
    area: string | null;
    city: string | null;
    propertyType: PropertyType;
    accessNotes: string | null;
    _count: { visits: number; contracts: number };
  }[];
  contracts: {
    id: string;
    contractNumber: string;
    status: ContractStatus;
    startDate: string;
    endDate: string;
    siteCount: number;
    totalAmount: string;
    advanceAmount: string;
    services: string[];
    siteName: string | null;
  }[];
  visits: {
    id: string;
    serviceType: string;
    scheduledDate: string;
    originalScheduledDate: string;
    status: VisitStatus;
    site: { siteName: string; area: string | null };
    technicianName: string | null;
  }[];
}

export function CustomerDetailClient({ customer }: { customer: CustomerDetailData }) {
  const router = useRouter();
  const [reminderEnabled, setReminderEnabled] = React.useState(customer.reminderEnabled);
  const [savingReminder, setSavingReminder] = React.useState(false);
  const [siteDialogOpen, setSiteDialogOpen] = React.useState(false);
  const [siteError, setSiteError] = React.useState<string | null>(null);

  const siteForm = useForm({
    resolver: zodResolver(createSiteSchema),
    defaultValues: {
      customerId: customer.id,
      siteName: "",
      address: "",
      area: "",
      city: "",
      propertyType: (customer.type === "B2B" ? "COMMERCIAL" : "RESIDENTIAL") as PropertyType,
      accessNotes: "",
      isActive: true,
    },
  });

  async function toggleReminder() {
    setSavingReminder(true);
    try {
      const next = !reminderEnabled;
      const res = await fetch(`/api/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminderEnabled: next }),
      });
      if (res.ok) {
        setReminderEnabled(next);
        router.refresh();
      }
    } finally {
      setSavingReminder(false);
    }
  }

  async function onCreateSite(values: CreateSiteInput) {
    setSiteError(null);
    const res = await fetch("/api/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, customerId: customer.id }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setSiteError(json?.error?.message ?? "Failed to create site");
      return;
    }
    setSiteDialogOpen(false);
    siteForm.reset();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="size-3.5" /> Back to Customers
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {customer.name}
            </h1>
            <Badge variant="outline">{CUSTOMER_TYPE_LABELS[customer.type]}</Badge>
            {customer.isGstRegistered && (
              <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">
                GST: {customer.gstin || "Registered"}
              </Badge>
            )}
            {customer.companyName && (
              <span className="text-sm text-slate-500">· {customer.companyName}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={reminderEnabled ? "default" : "outline"}
            size="sm"
            onClick={toggleReminder}
            disabled={savingReminder}
          >
            <Bell className="size-4" />
            {reminderEnabled ? "Pre-visit Reminder: ON (24h)" : "Pre-visit Reminder: OFF"}
          </Button>
        </div>
      </div>

      {/* Summary & Notification Config */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="border-slate-200 md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Contact & Tax Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <span className="text-xs text-slate-500 block">Phone</span>
              <span className="font-medium text-slate-900">{customer.phone || "Not on file"}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Email</span>
              <span className="font-medium text-slate-900">{customer.email || "Not on file"}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">GST Status</span>
              <span className="text-slate-700 font-mono text-xs">
                {customer.isGstRegistered
                  ? `Registered (${customer.gstin || "No GSTIN"})`
                  : "Non-GST"}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Billing Address</span>
              <span className="text-slate-700">{customer.billingAddress || "—"}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">Reminder Policy</CardTitle>
            <CardDescription>
              Configurable per customer (no SMS/WhatsApp sent in Phase 1).
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm space-y-1.5">
            <p className="text-slate-700">
              Status:{" "}
              <span className="font-medium">{reminderEnabled ? "Enabled" : "Disabled"}</span>
            </p>
            <p className="text-xs text-slate-500">
              Lead time: {customer.reminderHoursBefore} hours before scheduled visit.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Sites */}
      <Card className="border-slate-200">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">
              Sites & Properties ({customer.sites.length})
            </CardTitle>
            <CardDescription>Individual service locations under this customer</CardDescription>
          </div>
          <Dialog open={siteDialogOpen} onOpenChange={setSiteDialogOpen}>
            <DialogTrigger render={<Button size="sm" />}>
              <Plus className="size-4" />
              Add Site
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Add Customer Site</DialogTitle>
              </DialogHeader>
              {siteError && (
                <Alert variant="destructive">
                  <AlertDescription>{siteError}</AlertDescription>
                </Alert>
              )}
              <form
                onSubmit={siteForm.handleSubmit((v) => onCreateSite(v as CreateSiteInput))}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label>Site Name *</Label>
                  <Input {...siteForm.register("siteName")} placeholder="e.g. Warehouse B" />
                </div>
                <div className="space-y-1">
                  <Label>Property Type</Label>
                  <select
                    {...siteForm.register("propertyType")}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    {PROPERTY_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {PROPERTY_TYPE_LABELS[pt]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Address *</Label>
                  <Input {...siteForm.register("address")} placeholder="Full street address" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>Area / Zone</Label>
                    <Input {...siteForm.register("area")} />
                  </div>
                  <div className="space-y-1">
                    <Label>City</Label>
                    <Input {...siteForm.register("city")} />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSiteDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={siteForm.formState.isSubmitting}>
                    {siteForm.formState.isSubmitting && (
                      <Loader2 className="size-4 animate-spin" />
                    )}
                    Save Site
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {customer.sites.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No sites recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {customer.sites.map((site) => (
                <div
                  key={site.id}
                  className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium text-sm text-slate-900">
                      <Building2 className="size-4 text-slate-400" />
                      {site.siteName}
                    </div>
                    <Badge variant="outline" className="text-[11px]">
                      {PROPERTY_TYPE_LABELS[site.propertyType]}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 flex items-start gap-1.5">
                    <MapPin className="size-3.5 shrink-0 text-slate-400 mt-0.5" />
                    <span>
                      {site.address}
                      {site.area ? ` · ${site.area}` : ""}
                      {site.city ? `, ${site.city}` : ""}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {site._count.visits} visits · {site._count.contracts} contracts
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Contracts & Service History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">Contracts ({customer.contracts.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {customer.contracts.length === 0 ? (
              <p className="text-xs text-slate-500">No contracts linked to this customer.</p>
            ) : (
              <ul className="space-y-2.5">
                {customer.contracts.map((c) => (
                  <li key={c.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{c.contractNumber}</span>
                      <Badge variant="outline">{CONTRACT_STATUS_LABELS[c.status]}</Badge>
                    </div>
                    <p className="text-slate-700">{c.services.join(", ") || "Service Contract"}</p>
                    <p className="text-slate-500">
                      {c.siteCount} site(s) · {formatDisplayDate(c.startDate)} –{" "}
                      {formatDisplayDate(c.endDate)}
                    </p>
                    <p className="text-slate-600">
                      Total: ₹{Number(c.totalAmount).toLocaleString("en-IN")} · Advance: ₹
                      {Number(c.advanceAmount).toLocaleString("en-IN")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Service Visit History</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {customer.visits.length === 0 ? (
              <p className="text-xs text-slate-500 p-6">No service visits recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead>Date</TableHead>
                      <TableHead>Site</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Technician</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customer.visits.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="whitespace-nowrap">
                          {formatDisplayDate(v.scheduledDate)}
                          {v.originalScheduledDate !== v.scheduledDate && (
                            <span className="block text-[11px] text-amber-700">
                              Orig: {formatDisplayDate(v.originalScheduledDate)}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {v.site.siteName}
                          {v.site.area ? (
                            <span className="block text-[11px] text-slate-400">{v.site.area}</span>
                          ) : null}
                        </TableCell>
                        <TableCell>{v.serviceType}</TableCell>
                        <TableCell className="text-slate-600">
                          {v.technicianName || "Unassigned"}
                        </TableCell>
                        <TableCell>
                          <VisitStatusBadge status={v.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

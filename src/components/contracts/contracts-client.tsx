"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarPlus,
  CreditCard,
  FileText,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { formatDisplayDate, getTodayDateISO } from "@/lib/date";
import {
  CONTRACT_STATUSES,
  CONTRACT_STATUS_LABELS,
  SERVICE_FREQUENCIES,
  SERVICE_FREQUENCY_LABELS,
} from "@/modules/contracts/constants";
import {
  PAYMENT_FREQUENCIES,
  PAYMENT_FREQUENCY_LABELS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from "@/modules/payments/constants";
import { COMMON_PEST_SERVICE_TYPES } from "@/modules/services/constants";
import { PROPERTY_TYPES, PROPERTY_TYPE_LABELS } from "@/modules/sites/constants";
import {
  createContractSchema,
  type CreateContractInput,
} from "@/server/validations/contract";
import {
  recordPaymentSchema,
  type RecordPaymentInput,
} from "@/server/validations/payment";
import type { CustomerWithSitesOption } from "@/components/schedule/schedule-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import type {
  ContractStatus,
  PaymentFrequency,
  PaymentMethod,
  PropertyType,
  ServiceFrequency,
} from "@prisma/client";

export interface ContractListItem {
  id: string;
  contractNumber: string;
  siteCount: number;
  startDate: string;
  endDate: string;
  totalAmount: string;
  advanceAmount: string;
  receivedAmount: string;
  gstApplicable: boolean;
  gstin: string | null;
  paymentFrequency: PaymentFrequency;
  preferredDays: string[];
  preferredWeeks: number[];
  preferredShift: string | null;
  preferredTime: string | null;
  callBeforeVisit: boolean;
  constraintNotes: string | null;
  status: ContractStatus;
  customer: {
    id: string;
    name: string;
    companyName: string | null;
    isGstRegistered: boolean;
    gstin: string | null;
  };
  sites: { id: string; siteName: string; area: string | null; address: string }[];
  services: { id: string; serviceType: string; frequency: ServiceFrequency }[];
  _count: { visits: number; payments: number };
}

const WEEKDAY_OPTIONS = [
  { value: "MONDAY", label: "Mon" },
  { value: "TUESDAY", label: "Tue" },
  { value: "WEDNESDAY", label: "Wed" },
  { value: "THURSDAY", label: "Thu" },
  { value: "FRIDAY", label: "Fri" },
  { value: "SATURDAY", label: "Sat" },
  { value: "SUNDAY", label: "Sun" },
] as const;

const WEEK_OF_MONTH_OPTIONS = [
  { value: 1, label: "1st" },
  { value: 2, label: "2nd" },
  { value: 3, label: "3rd" },
  { value: 4, label: "4th" },
] as const;

export function ContractsClient({
  initialContracts,
  customers,
}: {
  initialContracts: ContractListItem[];
  customers: CustomerWithSitesOption[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [contracts, setContracts] = React.useState(initialContracts);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [open, setOpen] = React.useState(searchParams.get("new") === "1");
  const [error, setError] = React.useState<string | null>(null);
  const [generatingId, setGeneratingId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [paymentTarget, setPaymentTarget] = React.useState<ContractListItem | null>(null);
  const [paymentError, setPaymentError] = React.useState<string | null>(null);

  const today = getTodayDateISO();
  const nextYear = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;

  const form = useForm({
    resolver: zodResolver(createContractSchema),
    defaultValues: {
      clientMode: "NEW" as "NEW" | "EXISTING",
      customerId: customers[0]?.id ?? "",
      newCustomer: {
        type: "B2B" as "B2B" | "B2C",
        name: "",
        companyName: "",
        phone: "",
        email: "",
        billingAddress: "",
        reminderEnabled: false,
      },
      contractNumber: `AMC-${Date.now().toString().slice(-6)}`,
      gstApplicable: false,
      gstin: "",
      siteCount: 1,
      sites: [
        {
          siteName: "Site 1",
          address: "",
          area: "",
          city: "",
          propertyType: "COMMERCIAL" as PropertyType,
          accessNotes: "",
        },
      ],
      startDate: today,
      endDate: nextYear,
      totalAmount: 12000,
      advanceAmount: 0,
      advancePaymentDate: today,
      advancePaymentMethod: "BANK_TRANSFER" as PaymentMethod,
      advanceReference: "",
      paymentFrequency: "QUARTERLY" as PaymentFrequency,
      preferredDays: [] as ("MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY")[],
      preferredWeeks: [] as number[],
      preferredShift: "ANY" as "ANY" | "DAY" | "NIGHT",
      preferredTime: "",
      callBeforeVisit: false,
      constraintNotes: "",
      terms: "",
      notes: "",
      generateVisitsNow: true,
      services: [
        {
          serviceType: COMMON_PEST_SERVICE_TYPES[0],
          frequency: "ONCE_A_MONTH" as ServiceFrequency,
          visitsPerCycle: 1,
        },
      ],
    },
  });

  const serviceArray = useFieldArray({
    control: form.control,
    name: "services",
  });

  const siteArray = useFieldArray({
    control: form.control,
    name: "sites",
  });

  const paymentForm = useForm({
    resolver: zodResolver(recordPaymentSchema),
    defaultValues: {
      contractId: "",
      amount: 0,
      paymentDate: today,
      paymentMethod: "BANK_TRANSFER" as PaymentMethod,
      referenceNumber: "",
      notes: "",
    },
  });

  const clientMode = form.watch("clientMode");
  const newClientType = form.watch("newCustomer.type");
  const gstApplicable = form.watch("gstApplicable");
  const watchedSiteCount = form.watch("siteCount");
  const watchedPaymentFreq = form.watch("paymentFrequency");
  const watchedTotal = form.watch("totalAmount");
  const watchedAdvance = form.watch("advanceAmount");
  const watchedPreferredDays = (form.watch("preferredDays") ?? []) as string[];
  const watchedPreferredWeeks = (form.watch("preferredWeeks") ?? []) as number[];
  const watchedCallBefore = form.watch("callBeforeVisit");

  function toggleDay(day: (typeof WEEKDAY_OPTIONS)[number]["value"]) {
    const current = new Set(watchedPreferredDays) as Set<(typeof WEEKDAY_OPTIONS)[number]["value"]>;
    if (current.has(day)) current.delete(day);
    else current.add(day);
    form.setValue("preferredDays", Array.from(current));
  }

  function toggleWeek(week: number) {
    const current = new Set(watchedPreferredWeeks);
    if (current.has(week)) current.delete(week);
    else current.add(week);
    form.setValue(
      "preferredWeeks",
      Array.from(current).sort((a, b) => a - b)
    );
  }

  React.useEffect(() => {
    form.setValue("newCustomer.reminderEnabled", newClientType === "B2C");
  }, [newClientType, form]);

  // Synchronize site address blocks with "Number of Sites"
  React.useEffect(() => {
    const targetCount = Math.max(1, Math.min(50, Number(watchedSiteCount) || 1));
    const currentLen = siteArray.fields.length;
    if (targetCount > currentLen) {
      for (let i = currentLen; i < targetCount; i += 1) {
        siteArray.append({
          siteName: `Site ${i + 1}`,
          address: "",
          area: "",
          city: "",
          propertyType: newClientType === "B2B" ? "COMMERCIAL" : "RESIDENTIAL",
          accessNotes: "",
        });
      }
    } else if (targetCount < currentLen) {
      for (let i = currentLen - 1; i >= targetCount; i -= 1) {
        siteArray.remove(i);
      }
    }
  }, [watchedSiteCount, newClientType, siteArray]);

  async function refreshContracts(statusVal: string) {
    const sp = new URLSearchParams();
    if (statusVal) sp.set("status", statusVal);
    const res = await fetch(`/api/contracts?${sp.toString()}`, { cache: "no-store" });
    const json = await res.json();
    if (res.ok && json.success) {
      const rows = json.data as Array<{
        id: string;
        contractNumber: string;
        siteCount: number;
        startDate: string;
        endDate: string;
        totalAmount: string | number;
        advanceAmount: string | number;
        gstApplicable: boolean;
        gstin: string | null;
        paymentFrequency: PaymentFrequency;
        status: ContractStatus;
        customer: ContractListItem["customer"];
        contractSites?: { site: ContractListItem["sites"][number] }[];
        site?: ContractListItem["sites"][number] | null;
        services: ContractListItem["services"];
        payments?: { amount: string | number }[];
        _count: { visits: number; payments: number };
      }>;
      setContracts(
        rows.map((c) => {
          const received = (c.payments ?? []).reduce((acc, p) => acc + Number(p.amount), 0);
          const sites =
            c.contractSites && c.contractSites.length > 0
              ? c.contractSites.map((cs) => cs.site)
              : c.site
                ? [c.site]
                : [];
          return {
            id: c.id,
            contractNumber: c.contractNumber,
            siteCount: c.siteCount,
            startDate: String(c.startDate).slice(0, 10),
            endDate: String(c.endDate).slice(0, 10),
            totalAmount: String(c.totalAmount),
            advanceAmount: String(c.advanceAmount),
            receivedAmount: received.toFixed(2),
            gstApplicable: c.gstApplicable,
            gstin: c.gstin,
            paymentFrequency: c.paymentFrequency,
            preferredDays: (c as ContractListItem).preferredDays ?? [],
            preferredWeeks: (c as ContractListItem).preferredWeeks ?? [],
            preferredShift: (c as ContractListItem).preferredShift ?? null,
            preferredTime: (c as ContractListItem).preferredTime ?? null,
            callBeforeVisit: Boolean((c as ContractListItem).callBeforeVisit),
            constraintNotes: (c as ContractListItem).constraintNotes ?? null,
            status: c.status,
            customer: c.customer,
            sites,
            services: c.services,
            _count: c._count,
          };
        })
      );
    }
  }

  async function onSubmit(values: CreateContractInput) {
    setError(null);
    const res = await fetch("/api/contracts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json?.error?.message ?? "Failed to create contract");
      return;
    }
    setOpen(false);
    setNotice(`Contract ${values.contractNumber} created and client onboarded.`);
    form.reset({
      ...form.getValues(),
      contractNumber: `AMC-${Date.now().toString().slice(-6)}`,
      newCustomer: {
        type: "B2B",
        name: "",
        companyName: "",
        phone: "",
        email: "",
        billingAddress: "",
        reminderEnabled: false,
      },
      gstApplicable: false,
      gstin: "",
      siteCount: 1,
      sites: [
        {
          siteName: "Site 1",
          address: "",
          area: "",
          city: "",
          propertyType: "COMMERCIAL",
          accessNotes: "",
        },
      ],
      advanceAmount: 0,
      advanceReference: "",
    });
    await refreshContracts(statusFilter);
    router.refresh();
  }

  async function handleGenerateVisits(contractId: string) {
    setGeneratingId(contractId);
    setNotice(null);
    try {
      const res = await fetch(`/api/contracts/${contractId}/generate-visits`, {
        method: "POST",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setNotice(`Generated ${json.data.createdCount} scheduled service visit(s).`);
        await refreshContracts(statusFilter);
      }
    } finally {
      setGeneratingId(null);
    }
  }

  function openRecordPayment(contract: ContractListItem) {
    const remaining = Math.max(
      0,
      Number(contract.totalAmount) - Number(contract.receivedAmount)
    );
    setPaymentError(null);
    paymentForm.reset({
      contractId: contract.id,
      amount: Number(remaining.toFixed(2)),
      paymentDate: today,
      paymentMethod: "BANK_TRANSFER",
      referenceNumber: "",
      notes: "",
    });
    setPaymentTarget(contract);
  }

  async function onRecordPayment(values: RecordPaymentInput) {
    setPaymentError(null);
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setPaymentError(json?.error?.message ?? "Failed to record payment");
      return;
    }
    setNotice(
      `Recorded payment of ₹${Number(values.amount).toLocaleString("en-IN")} for ${paymentTarget?.contractNumber}.`
    );
    setPaymentTarget(null);
    await refreshContracts(statusFilter);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Contracts & Client Onboarding
          </h1>
          <p className="text-sm text-slate-500">
            Onboard new clients directly with their contract, sites, required services, GST
            details, and advance payment.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button />}>
            <Plus className="size-4" />
            New Contract / Onboard Client
          </DialogTrigger>
          <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>New Contract & Client Onboarding</DialogTitle>
              <DialogDescription>
                Add a new client (or pick an existing client), specify sites, select required pest
                control services, GST, and advance payment.
              </DialogDescription>
            </DialogHeader>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form
              onSubmit={form.handleSubmit((v) => onSubmit(v as CreateContractInput))}
              className="space-y-5"
            >
              {/* 1. Client Onboarding / Selection */}
              <div className="space-y-3 rounded-lg border border-slate-200 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    1. Client Details
                  </span>
                  {customers.length > 0 && (
                    <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => form.setValue("clientMode", "NEW")}
                        className={`rounded px-2.5 py-1 font-medium transition-colors ${
                          clientMode === "NEW"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-500"
                        }`}
                      >
                        New Client
                      </button>
                      <button
                        type="button"
                        onClick={() => form.setValue("clientMode", "EXISTING")}
                        className={`rounded px-2.5 py-1 font-medium transition-colors ${
                          clientMode === "EXISTING"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-500"
                        }`}
                      >
                        Existing Client
                      </button>
                    </div>
                  )}
                </div>

                {clientMode === "NEW" ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Client Type *</Label>
                      <select
                        {...form.register("newCustomer.type")}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                      >
                        <option value="B2B">Commercial (B2B)</option>
                        <option value="B2C">Residential (B2C)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Contact / Client Name *</Label>
                      <Input
                        {...form.register("newCustomer.name")}
                        placeholder="e.g. Rajesh Sharma"
                      />
                      {form.formState.errors.newCustomer?.name && (
                        <p className="text-xs text-rose-600">
                          {form.formState.errors.newCustomer.name.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label>Company / Business Name</Label>
                      <Input
                        {...form.register("newCustomer.companyName")}
                        placeholder="e.g. Horizon Foods Pvt Ltd"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Primary Phone *</Label>
                      <Input
                        {...form.register("newCustomer.phone")}
                        placeholder="+91 98..."
                      />
                      {form.formState.errors.newCustomer?.phone && (
                        <p className="text-xs text-rose-600">
                          {form.formState.errors.newCustomer.phone.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label>Email</Label>
                      <Input type="email" {...form.register("newCustomer.email")} />
                    </div>
                    <div className="space-y-1">
                      <Label>Contract Number *</Label>
                      <Input {...form.register("contractNumber")} />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Select Existing Client *</Label>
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
                      <Label>Contract Number *</Label>
                      <Input {...form.register("contractNumber")} />
                    </div>
                  </div>
                )}

                {/* GST Toggle + GSTIN */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-800">GST Applicable</p>
                      <p className="text-xs text-slate-500">
                        Toggle ON if this client/contract requires GST billing.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(gstApplicable)}
                      onClick={() => form.setValue("gstApplicable", !gstApplicable)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        gstApplicable ? "bg-emerald-700" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block size-5 rounded-full bg-white shadow transition-transform ${
                          gstApplicable ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  {gstApplicable && (
                    <div className="space-y-1">
                      <Label>GSTIN Number *</Label>
                      <Input
                        {...form.register("gstin")}
                        placeholder="15-character GSTIN (e.g. 19ABCDE1234F1Z5)"
                        className="bg-white uppercase font-mono"
                        maxLength={15}
                      />
                      {form.formState.errors.gstin && (
                        <p className="text-xs text-rose-600">
                          {form.formState.errors.gstin.message}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 2. Services Required (Dropdown of all services) */}
              <div className="space-y-2.5 rounded-lg border border-slate-200 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    2. Services Required
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      serviceArray.append({
                        serviceType: COMMON_PEST_SERVICE_TYPES[1],
                        frequency: "ONCE_A_MONTH",
                        visitsPerCycle: 1,
                      })
                    }
                  >
                    <Plus className="size-3.5" />
                    Add Service
                  </Button>
                </div>

                <div className="space-y-2">
                  {serviceArray.fields.map((field, index) => {
                    const freq = form.watch(`services.${index}.frequency`);
                    return (
                      <div
                        key={field.id}
                        className="grid grid-cols-1 gap-2 rounded border border-slate-100 bg-slate-50 p-2.5 sm:grid-cols-12 items-end"
                      >
                        <div className="sm:col-span-5 space-y-1">
                          <Label className="text-xs">Select Service *</Label>
                          <select
                            {...form.register(`services.${index}.serviceType`)}
                            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                          >
                            {COMMON_PEST_SERVICE_TYPES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-4 space-y-1">
                          <Label className="text-xs">Service Frequency</Label>
                          <select
                            {...form.register(`services.${index}.frequency`)}
                            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                          >
                            {SERVICE_FREQUENCIES.map((sf) => (
                              <option key={sf} value={sf}>
                                {SERVICE_FREQUENCY_LABELS[sf]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2 space-y-1">
                          {freq === "CUSTOM" ? (
                            <>
                              <Label className="text-xs">Every N Days</Label>
                              <Input
                                type="number"
                                min={1}
                                {...form.register(`services.${index}.customIntervalDays`)}
                                className="bg-white"
                              />
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-400">Auto interval</span>
                          )}
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            disabled={serviceArray.fields.length <= 1}
                            onClick={() => serviceArray.remove(index)}
                          >
                            <Trash2 className="size-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. Number of Sites + Address of Each Site */}
              <div className="space-y-3 rounded-lg border border-slate-200 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    3. Sites & Addresses
                  </span>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="siteCount" className="text-xs">
                      Number of Sites:
                    </Label>
                    <Input
                      id="siteCount"
                      type="number"
                      min={1}
                      max={50}
                      {...form.register("siteCount")}
                      className="w-20 h-7 text-center"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {siteArray.fields.map((field, index) => (
                    <div
                      key={field.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5"
                    >
                      <div className="text-xs font-medium text-slate-700">
                        Site #{index + 1}
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Site / Branch Name *</Label>
                          <Input
                            {...form.register(`sites.${index}.siteName`)}
                            className="bg-white"
                            placeholder={`e.g. Branch ${index + 1}`}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Property Type</Label>
                          <select
                            {...form.register(`sites.${index}.propertyType`)}
                            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                          >
                            {PROPERTY_TYPES.map((pt) => (
                              <option key={pt} value={pt}>
                                {PROPERTY_TYPE_LABELS[pt]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <Label className="text-xs">Full Site Address *</Label>
                          <Input
                            {...form.register(`sites.${index}.address`)}
                            className="bg-white"
                            placeholder="Building, street, floor, landmark..."
                          />
                          {form.formState.errors.sites?.[index]?.address && (
                            <p className="text-xs text-rose-600">
                              {form.formState.errors.sites[index]?.address?.message}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Area / Zone</Label>
                          <Input
                            {...form.register(`sites.${index}.area`)}
                            className="bg-white"
                            placeholder="e.g. Salt Lake"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">City</Label>
                          <Input {...form.register(`sites.${index}.city`)} className="bg-white" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4. Schedule Dates & Payments (Total + Advance) */}
              <div className="space-y-3 rounded-lg border border-slate-200 p-3.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  4. Contract Period & Payments
                </span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Start Date *</Label>
                    <Input type="date" {...form.register("startDate")} />
                  </div>
                  <div className="space-y-1">
                    <Label>End Date *</Label>
                    <Input type="date" {...form.register("endDate")} />
                  </div>

                  <div className="space-y-1">
                    <Label>Total Contract Amount (₹) *</Label>
                    <Input type="number" step="0.01" {...form.register("totalAmount")} />
                  </div>
                  <div className="space-y-1">
                    <Label>Payment Frequency *</Label>
                    <select
                      {...form.register("paymentFrequency")}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                    >
                      {PAYMENT_FREQUENCIES.map((pf) => (
                        <option key={pf} value={pf}>
                          {PAYMENT_FREQUENCY_LABELS[pf]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {watchedPaymentFreq === "CUSTOM" && (
                    <div className="space-y-1">
                      <Label>Custom Payment Interval (Days)</Label>
                      <Input type="number" {...form.register("paymentFrequencyDays")} />
                    </div>
                  )}

                  <div className="space-y-1">
                    <Label>Advance Payment Received (₹)</Label>
                    <Input type="number" step="0.01" {...form.register("advanceAmount")} />
                    {form.formState.errors.advanceAmount && (
                      <p className="text-xs text-rose-600">
                        {form.formState.errors.advanceAmount.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <Label>Advance Payment Method</Label>
                    <select
                      {...form.register("advancePaymentMethod")}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                    >
                      {PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {PAYMENT_METHOD_LABELS[pm]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label>Advance Payment Date</Label>
                    <Input type="date" {...form.register("advancePaymentDate")} />
                  </div>

                  <div className="space-y-1">
                    <Label>Advance Reference / UTR / Cheque No</Label>
                    <Input {...form.register("advanceReference")} placeholder="Optional" />
                  </div>
                </div>

                <div className="rounded bg-slate-50 px-3 py-2 text-xs text-slate-600 flex flex-wrap gap-4">
                  <span>
                    Total: <strong>₹{Number(watchedTotal || 0).toLocaleString("en-IN")}</strong>
                  </span>
                  <span>
                    Advance:{" "}
                    <strong>₹{Number(watchedAdvance || 0).toLocaleString("en-IN")}</strong>
                  </span>
                  <span>
                    Remaining Balance:{" "}
                    <strong>
                      ₹
                      {Math.max(
                        0,
                        Number(watchedTotal || 0) - Number(watchedAdvance || 0)
                      ).toLocaleString("en-IN")}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 5. Visit Scheduling Constraints */}
              <div className="space-y-3 rounded-lg border border-slate-200 p-3.5">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                    5. Visit Scheduling Constraints (Optional)
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Restrict generated visits to specific days (e.g. Only Saturday, Monday &
                    Friday, or 1st & 3rd Saturday). Leave blank for any day.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Allowed Service Days</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAY_OPTIONS.map((d) => {
                      const active = watchedPreferredDays.includes(d.value);
                      return (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => toggleDay(d.value)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Specific Week(s) of Month</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {WEEK_OF_MONTH_OPTIONS.map((w) => {
                        const active = watchedPreferredWeeks.includes(w.value);
                        return (
                          <button
                            key={w.value}
                            type="button"
                            onClick={() => toggleWeek(w.value)}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                              active
                                ? "border-emerald-700 bg-emerald-700 text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Shift Preference</Label>
                    <select
                      {...form.register("preferredShift")}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                    >
                      <option value="ANY">Any Time</option>
                      <option value="DAY">Day Shift</option>
                      <option value="NIGHT">Night Shift</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Preferred Time</Label>
                    <Input
                      {...form.register("preferredTime")}
                      placeholder="e.g. 4:00 PM or 10:00 PM"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(watchedCallBefore)}
                      onChange={(e) => form.setValue("callBeforeVisit", e.target.checked)}
                      className="size-4 rounded border-slate-300"
                    />
                    <span>Call / confirm with client before sending technician</span>
                  </label>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Constraint / Access Notes</Label>
                  <Input
                    {...form.register("constraintNotes")}
                    placeholder="e.g. Contact Madhu 9804821076 before visit"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="generateVisitsNow"
                  type="checkbox"
                  {...form.register("generateVisitsNow")}
                />
                <Label htmlFor="generateVisitsNow" className="text-xs font-normal">
                  Generate scheduled service visits immediately across all sites for this contract
                </Label>
              </div>

              <div className="space-y-1">
                <Label>Terms / Notes</Label>
                <Textarea rows={2} {...form.register("terms")} />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
                  Save Contract & Onboard Client
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {notice && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <Card className="border-slate-200">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Contract Register</CardTitle>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              void refreshContracts(e.target.value);
            }}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
          >
            <option value="">All statuses</option>
            {CONTRACT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {CONTRACT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </CardHeader>

        <CardContent className="p-0">
          {contracts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <FileText className="size-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">No contracts found</p>
              <p className="text-xs text-slate-500">
                Create a contract to onboard a new client, add their sites, services, GST, and
                advance payment.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Contract & GST</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Sites</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Services Required</TableHead>
                    <TableHead>Payment Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contracts.map((c) => {
                    const total = Number(c.totalAmount);
                    const received = Number(c.receivedAmount);
                    const balance = Math.max(0, total - received);
                    return (
                      <TableRow key={c.id}>
                        <TableCell>
                          <div className="font-medium text-slate-900">{c.contractNumber}</div>
                          {c.gstApplicable ? (
                            <div className="text-[11px] font-mono text-emerald-700">
                              GST: {c.gstin || "Yes"}
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-400">Non-GST</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Link
                            href={`/customers/${c.customer.id}`}
                            className="font-medium text-slate-900 hover:underline"
                          >
                            {c.customer.name}
                          </Link>
                          {c.customer.companyName && (
                            <div className="text-xs text-slate-500">{c.customer.companyName}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium text-slate-800">
                            {c.sites.length || c.siteCount} site(s)
                          </div>
                          <div className="text-slate-500 max-w-[180px] truncate">
                            {c.sites.map((s) => s.siteName).join(", ") || "—"}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-slate-600">
                          {formatDisplayDate(c.startDate)} – {formatDisplayDate(c.endDate)}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-0.5">
                            {c.services.map((s) => (
                              <div key={s.id} className="text-xs text-slate-700">
                                <span className="font-medium">{s.serviceType}</span>{" "}
                                <span className="text-slate-500">
                                  ({SERVICE_FREQUENCY_LABELS[s.frequency]})
                                </span>
                              </div>
                            ))}
                            {(c.preferredDays.length > 0 ||
                              c.preferredShift ||
                              c.preferredTime ||
                              c.callBeforeVisit) && (
                              <div className="pt-0.5 text-[11px] text-amber-700">
                                {c.preferredWeeks.length > 0
                                  ? `Wk ${c.preferredWeeks.join(",")} `
                                  : ""}
                                {c.preferredDays.length > 0
                                  ? c.preferredDays.map((d) => d.slice(0, 3)).join("/")
                                  : ""}
                                {c.preferredShift ? ` · ${c.preferredShift}` : ""}
                                {c.preferredTime ? ` · ${c.preferredTime}` : ""}
                                {c.callBeforeVisit ? " · Call first" : ""}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-900">
                            Total: ₹{total.toLocaleString("en-IN")}
                          </div>
                          <div className="text-emerald-700">
                            Paid: ₹{received.toLocaleString("en-IN")}
                          </div>
                          <div className={balance > 0 ? "text-amber-700 font-medium" : "text-slate-400"}>
                            Bal: ₹{balance.toLocaleString("en-IN")}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{CONTRACT_STATUS_LABELS[c.status]}</Badge>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {balance > 0 && (
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => openRecordPayment(c)}
                              >
                                <CreditCard className="size-3.5" />
                                Update Payment
                              </Button>
                            )}
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={generatingId === c.id}
                              onClick={() => handleGenerateVisits(c.id)}
                              title={`${c._count.visits} visits scheduled`}
                            >
                              {generatingId === c.id ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <CalendarPlus className="size-3.5" />
                              )}
                              Visits ({c._count.visits})
                            </Button>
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

      {/* Record / Update Payment Dialog */}
      <Dialog
        open={Boolean(paymentTarget)}
        onOpenChange={(o) => !o && setPaymentTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payment — {paymentTarget?.contractNumber}</DialogTitle>
            <DialogDescription>
              Client: {paymentTarget?.customer.name}. Remaining balance: ₹
              {paymentTarget
                ? Math.max(
                    0,
                    Number(paymentTarget.totalAmount) - Number(paymentTarget.receivedAmount)
                  ).toLocaleString("en-IN")
                : 0}
            </DialogDescription>
          </DialogHeader>

          {paymentError && (
            <Alert variant="destructive">
              <AlertDescription>{paymentError}</AlertDescription>
            </Alert>
          )}

          <form
            onSubmit={paymentForm.handleSubmit((v) =>
              onRecordPayment(v as RecordPaymentInput)
            )}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Payment Amount (₹) *</Label>
              <Input type="number" step="0.01" {...paymentForm.register("amount")} />
            </div>
            <div className="space-y-1">
              <Label>Payment Date *</Label>
              <Input type="date" {...paymentForm.register("paymentDate")} />
            </div>
            <div className="space-y-1">
              <Label>Payment Method *</Label>
              <select
                {...paymentForm.register("paymentMethod")}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {PAYMENT_METHOD_LABELS[pm]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Reference / UTR / Cheque No</Label>
              <Input {...paymentForm.register("referenceNumber")} />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea rows={2} {...paymentForm.register("notes")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPaymentTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={paymentForm.formState.isSubmitting}>
                {paymentForm.formState.isSubmitting && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                Save Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

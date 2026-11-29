"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Loader2,
  Wallet,
} from "lucide-react";
import { formatDisplayDate, getTodayDateISO } from "@/lib/date";
import {
  PAYMENT_FREQUENCY_LABELS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from "@/modules/payments/constants";
import {
  recordPaymentSchema,
  type RecordPaymentInput,
} from "@/server/validations/payment";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import type { ContractStatus, PaymentFrequency, PaymentMethod } from "@prisma/client";

export interface PaymentsOverviewData {
  totals: {
    totalContractValue: number;
    totalReceived: number;
    totalOutstanding: number;
    totalOverdue: number;
  };
  contracts: {
    id: string;
    contractNumber: string;
    status: ContractStatus;
    gstApplicable: boolean;
    gstin: string | null;
    paymentFrequency: PaymentFrequency;
    startDate: string;
    endDate: string;
    totalAmount: number;
    advanceAmount: number;
    receivedAmount: number;
    outstandingBalance: number;
    overdueAmount: number;
    customer: {
      id: string;
      name: string;
      companyName: string | null;
      phone: string | null;
      isGstRegistered: boolean;
      gstin: string | null;
    };
    services: string[];
    paymentCount: number;
  }[];
  recentPayments: {
    id: string;
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    referenceNumber: string | null;
    isAdvance: boolean;
    notes: string | null;
    customer: { id: string; name: string; companyName: string | null };
    contract: { id: string; contractNumber: string };
  }[];
}

export function PaymentsClient({
  initialData,
}: {
  initialData: PaymentsOverviewData;
}) {
  const router = useRouter();
  const [data, setData] = React.useState(initialData);
  const [targetContract, setTargetContract] = React.useState<
    PaymentsOverviewData["contracts"][number] | null
  >(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const today = getTodayDateISO();
  const form = useForm({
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

  async function refreshPayments() {
    const res = await fetch("/api/payments", { cache: "no-store" });
    const json = await res.json();
    if (res.ok && json.success) {
      setData(json.data);
    }
  }

  function openPaymentModal(contract: PaymentsOverviewData["contracts"][number]) {
    setError(null);
    form.reset({
      contractId: contract.id,
      amount: contract.outstandingBalance,
      paymentDate: today,
      paymentMethod: "BANK_TRANSFER",
      referenceNumber: "",
      notes: "",
    });
    setTargetContract(contract);
  }

  async function onSubmit(values: RecordPaymentInput) {
    setError(null);
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json?.error?.message ?? "Failed to record payment");
      return;
    }
    setNotice(
      `Payment of ₹${Number(values.amount).toLocaleString("en-IN")} recorded for ${targetContract?.contractNumber}.`
    );
    setTargetContract(null);
    await refreshPayments();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Payments & Balances
          </h1>
          <p className="text-sm text-slate-500">
            Track contract value, advance received, remaining balances, overdue installments, and
            record new payments.
          </p>
        </div>

        <Button variant="outline" render={<Link href="/contracts" />}>
          Go to Contracts
        </Button>
      </div>

      {notice && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Total Contract Value"
          value={data.totals.totalContractValue}
          icon={<IndianRupee className="size-4 text-slate-600" />}
        />
        <SummaryCard
          title="Amount Received"
          value={data.totals.totalReceived}
          icon={<CheckCircle2 className="size-4 text-emerald-600" />}
        />
        <SummaryCard
          title="Outstanding Balance"
          value={data.totals.totalOutstanding}
          icon={<Wallet className="size-4 text-amber-600" />}
        />
        <SummaryCard
          title="Overdue Amount"
          value={data.totals.totalOverdue}
          icon={<AlertTriangle className="size-4 text-rose-600" />}
        />
      </div>

      {/* Contract Balances */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-base">Contract Payment Ledger</CardTitle>
          <CardDescription>
            Record installment or balance payments as funds are received from clients.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {data.contracts.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No contracts found. Create a contract to start tracking payments.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Contract</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Payment Schedule</TableHead>
                    <TableHead>Total Value</TableHead>
                    <TableHead>Advance</TableHead>
                    <TableHead>Received</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Overdue</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.contracts.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className="font-medium text-slate-900">{c.contractNumber}</div>
                        <div className="text-[11px] text-slate-500">
                          {c.gstApplicable ? `GST: ${c.gstin}` : "Non-GST"}
                        </div>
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
                      <TableCell className="text-xs text-slate-600">
                        {PAYMENT_FREQUENCY_LABELS[c.paymentFrequency]}
                      </TableCell>
                      <TableCell className="font-medium">
                        ₹{c.totalAmount.toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        ₹{c.advanceAmount.toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell className="font-medium text-emerald-700">
                        ₹{c.receivedAmount.toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell className="font-medium text-amber-700">
                        ₹{c.outstandingBalance.toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell>
                        {c.overdueAmount > 0 ? (
                          <span className="font-medium text-rose-700">
                            ₹{c.overdueAmount.toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">₹0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {c.outstandingBalance > 0 ? (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => openPaymentModal(c)}
                          >
                            <CreditCard className="size-3.5" />
                            Record Payment
                          </Button>
                        ) : (
                          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Settled
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments History */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-base">Payment History</CardTitle>
          <CardDescription>All recorded advance and installment receipts</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {data.recentPayments.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Date</TableHead>
                    <TableHead>Contract</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentPayments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDisplayDate(p.paymentDate)}
                      </TableCell>
                      <TableCell className="font-medium">{p.contract.contractNumber}</TableCell>
                      <TableCell>{p.customer.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {p.isAdvance ? "Advance" : "Installment"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {PAYMENT_METHOD_LABELS[p.paymentMethod]}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {p.referenceNumber || "—"}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-emerald-700">
                        ₹{p.amount.toLocaleString("en-IN")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Record Payment Modal */}
      <Dialog
        open={Boolean(targetContract)}
        onOpenChange={(o) => !o && setTargetContract(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payment — {targetContract?.contractNumber}</DialogTitle>
            <DialogDescription>
              Client: {targetContract?.customer.name}. Outstanding balance: ₹
              {targetContract?.outstandingBalance.toLocaleString("en-IN")}
            </DialogDescription>
          </DialogHeader>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form
            onSubmit={form.handleSubmit((v) => onSubmit(v as RecordPaymentInput))}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Amount (₹) *</Label>
              <Input type="number" step="0.01" {...form.register("amount")} />
            </div>
            <div className="space-y-1">
              <Label>Payment Date *</Label>
              <Input type="date" {...form.register("paymentDate")} />
            </div>
            <div className="space-y-1">
              <Label>Method *</Label>
              <select
                {...form.register("paymentMethod")}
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
              <Input {...form.register("referenceNumber")} />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea rows={2} {...form.register("notes")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTargetContract(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Save Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryCard({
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
          ₹{value.toLocaleString("en-IN")}
        </div>
      </CardContent>
    </Card>
  );
}

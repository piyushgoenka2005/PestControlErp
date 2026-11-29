"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, FilePlus2, Loader2, Search, Users } from "lucide-react";
import { CUSTOMER_TYPE_LABELS } from "@/modules/customers/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CustomerType } from "@prisma/client";

export interface CustomerListItem {
  id: string;
  customerCode: string | null;
  type: CustomerType;
  name: string;
  companyName: string | null;
  phone: string | null;
  email: string | null;
  isGstRegistered: boolean;
  gstin: string | null;
  isActive: boolean;
  reminderEnabled: boolean;
  sites: { id: string; siteName: string; area: string | null }[];
  _count: { sites: number; contracts: number; visits: number };
}

export function CustomersClient({
  initialItems,
  initialTotal,
}: {
  initialItems: CustomerListItem[];
  initialTotal: number;
}) {
  const [items, setItems] = React.useState(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const loadCustomers = React.useCallback(async (q: string, t: string) => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("search", q.trim());
      if (t) sp.set("type", t);
      const res = await fetch(`/api/customers?${sp.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setItems(json.data.items);
        setTotal(json.data.total);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const firstRun = React.useRef(true);
  React.useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void loadCustomers(search, typeFilter);
    }, 220);
    return () => clearTimeout(timer);
  }, [search, typeFilter, loadCustomers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Customers</h1>
          <p className="text-sm text-slate-500">
            Active client directory ({total} total). New clients are onboarded when creating a
            contract.
          </p>
        </div>

        <Button render={<Link href="/contracts?new=1" />}>
          <FilePlus2 className="size-4" />
          Onboard Client via Contract
        </Button>
      </div>

      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">Customer Directory</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" />
                <Input
                  placeholder="Search name, company, phone, area..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="">All types</option>
                <option value="B2B">B2B (Commercial)</option>
                <option value="B2C">B2C (Residential)</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading && (
            <div className="px-4 py-2 text-xs text-slate-500 flex items-center gap-1.5">
              <Loader2 className="size-3.5 animate-spin" /> Loading customers...
            </div>
          )}
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center px-4">
              <Users className="size-8 text-slate-300" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-700">No customers found</p>
                <p className="text-xs text-slate-500">
                  Onboard a new client in Contracts or import your December schedule spreadsheet.
                </p>
              </div>
              <Button size="sm" render={<Link href="/contracts?new=1" />}>
                Create Contract & Onboard Client
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Customer</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>GST</TableHead>
                    <TableHead>Sites</TableHead>
                    <TableHead>Contracts</TableHead>
                    <TableHead>Visits</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium text-slate-900">
                        <Link href={`/customers/${c.id}`} className="hover:underline">
                          {c.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {CUSTOMER_TYPE_LABELS[c.type]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-600">{c.companyName || "—"}</TableCell>
                      <TableCell className="text-slate-600">{c.phone || "—"}</TableCell>
                      <TableCell>
                        {c.isGstRegistered ? (
                          <span className="text-xs font-mono text-emerald-700">
                            {c.gstin || "GST"}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Non-GST</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                          <Building2 className="size-3.5 text-slate-400" />
                          {c._count.sites}
                        </span>
                      </TableCell>
                      <TableCell className="text-slate-600">{c._count.contracts}</TableCell>
                      <TableCell className="text-slate-600">{c._count.visits}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          variant="outline"
                          render={<Link href={`/customers/${c.id}`} />}
                        >
                          View
                        </Button>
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
  );
}

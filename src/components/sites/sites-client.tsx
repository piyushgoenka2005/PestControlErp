"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Loader2, Plus, Search } from "lucide-react";
import { PROPERTY_TYPE_LABELS, PROPERTY_TYPES } from "@/modules/sites/constants";
import { createSiteSchema, type CreateSiteInput } from "@/server/validations/site";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import type { PropertyType } from "@prisma/client";

export interface SiteListItem {
  id: string;
  siteName: string;
  address: string;
  area: string | null;
  city: string | null;
  propertyType: PropertyType;
  customer: {
    id: string;
    name: string;
    companyName: string | null;
    phone: string | null;
  };
  _count: { visits: number; contracts: number };
}

export function SitesClient({
  initialSites,
  customers,
}: {
  initialSites: SiteListItem[];
  customers: { id: string; name: string; companyName: string | null }[];
}) {
  const router = useRouter();
  const [sites, setSites] = React.useState(initialSites);
  const [search, setSearch] = React.useState("");
  const [propertyFilter, setPropertyFilter] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const form = useForm({
    resolver: zodResolver(createSiteSchema),
    defaultValues: {
      customerId: customers[0]?.id ?? "",
      siteName: "",
      address: "",
      area: "",
      city: "",
      propertyType: "RESIDENTIAL" as PropertyType,
      accessNotes: "",
      isActive: true,
    },
  });

  const loadSites = React.useCallback(async (q: string, pt: string) => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("search", q.trim());
    if (pt) sp.set("propertyType", pt);
    const res = await fetch(`/api/sites?${sp.toString()}`, { cache: "no-store" });
    const json = await res.json();
    if (res.ok && json.success) {
      setSites(json.data.items);
    }
  }, []);

  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => void loadSites(search, propertyFilter), 220);
    return () => clearTimeout(t);
  }, [search, propertyFilter, loadSites]);

  async function onSubmit(values: CreateSiteInput) {
    setError(null);
    const res = await fetch("/api/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json?.error?.message ?? "Failed to create site");
      return;
    }
    setOpen(false);
    form.reset();
    await loadSites(search, propertyFilter);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Sites & Properties
          </h1>
          <p className="text-sm text-slate-500">
            All serviced premises linked to customer accounts.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button disabled={customers.length === 0} />}>
            <Plus className="size-4" />
            Add Site
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>New Service Site</DialogTitle>
            </DialogHeader>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form
              onSubmit={form.handleSubmit((v) => onSubmit(v as CreateSiteInput))}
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
                <Label>Site Name *</Label>
                <Input {...form.register("siteName")} placeholder="e.g. Main Kitchen / Unit 4" />
              </div>
              <div className="space-y-1">
                <Label>Property Type</Label>
                <select
                  {...form.register("propertyType")}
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
                <Input {...form.register("address")} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Area</Label>
                  <Input {...form.register("area")} />
                </div>
                <div className="space-y-1">
                  <Label>City</Label>
                  <Input {...form.register("city")} />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
                  Save Site
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">Registered Sites</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" />
                <Input
                  placeholder="Search site, address, area, customer..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
              </div>
              <select
                value={propertyFilter}
                onChange={(e) => setPropertyFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="">All property types</option>
                {PROPERTY_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {PROPERTY_TYPE_LABELS[pt]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {sites.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <Building2 className="size-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">No sites found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Site</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Property Type</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>Visits</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sites.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium text-slate-900">{s.siteName}</TableCell>
                      <TableCell>
                        <Link
                          href={`/customers/${s.customer.id}`}
                          className="text-slate-700 hover:underline"
                        >
                          {s.customer.name}
                          {s.customer.companyName ? ` (${s.customer.companyName})` : ""}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{PROPERTY_TYPE_LABELS[s.propertyType]}</Badge>
                      </TableCell>
                      <TableCell className="text-slate-600">{s.area || "—"}</TableCell>
                      <TableCell className="max-w-[260px] truncate text-slate-600">
                        {s.address}
                      </TableCell>
                      <TableCell className="text-slate-600">{s._count.visits}</TableCell>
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

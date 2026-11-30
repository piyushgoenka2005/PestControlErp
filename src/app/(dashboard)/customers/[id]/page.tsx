import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { formatDateISO } from "@/lib/date";
import { loadServerData } from "@/lib/server-query";
import { customerService } from "@/server/services/customer.service";
import {
  CustomerDetailClient,
  type CustomerDetailData,
} from "@/components/customers/customer-detail-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

function serializeCustomerDetail(
  raw: NonNullable<Awaited<ReturnType<typeof customerService.getById>>>
): CustomerDetailData {
  return {
    id: raw.id,
    customerCode: raw.customerCode,
    type: raw.type,
    name: raw.name,
    companyName: raw.companyName,
    phone: raw.phone,
    alternatePhone: raw.alternatePhone,
    email: raw.email,
    billingAddress: raw.billingAddress,
    isGstRegistered: raw.isGstRegistered,
    gstin: raw.gstin,
    notes: raw.notes,
    isActive: raw.isActive,
    reminderEnabled: raw.reminderEnabled,
    reminderHoursBefore: raw.reminderHoursBefore,
    sites: raw.sites.map((s) => ({
      id: s.id,
      siteName: s.siteName,
      address: s.address,
      area: s.area,
      city: s.city,
      propertyType: s.propertyType,
      accessNotes: s.accessNotes,
      _count: s._count,
    })),
    contracts: raw.contracts.map((c) => ({
      id: c.id,
      contractNumber: c.contractNumber,
      status: c.status,
      startDate: formatDateISO(c.startDate),
      endDate: formatDateISO(c.endDate),
      siteCount: c.siteCount,
      totalAmount: c.totalAmount.toString(),
      advanceAmount: c.advanceAmount.toString(),
      services: c.services.map((s) => s.serviceType),
      siteName: c.site?.siteName ?? null,
    })),
    visits: raw.visits.map((v) => ({
      id: v.id,
      serviceType: v.serviceType,
      scheduledDate: formatDateISO(v.scheduledDate),
      originalScheduledDate: formatDateISO(v.originalScheduledDate),
      status: v.status,
      site: { siteName: v.site.siteName, area: v.site.area },
      technicianName: v.assignments[0]?.technician.name ?? null,
    })),
  };
}

async function CustomerDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const result = await loadServerData(
    () => customerService.getById(id),
    "customer-detail"
  );

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  if (!result.data) {
    notFound();
  }

  return <CustomerDetailClient customer={serializeCustomerDetail(result.data)} />;
}

export default function CustomerDetailPage(
  props: PageProps<"/customers/[id]">
) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading customer...</div>}>
      <CustomerDetailContent params={props.params} />
    </Suspense>
  );
}

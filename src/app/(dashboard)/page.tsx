import { Suspense } from "react";
import { connection } from "next/server";
import { getTodayDateISO } from "@/lib/date";
import { dashboardService } from "@/server/services/dashboard.service";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParams;
  const dateParam = typeof sp.date === "string" ? sp.date : getTodayDateISO();
  const initialData = await dashboardService.getDashboardData({ dateStr: dateParam });

  return <DashboardClient initialData={initialData} />;
}

export default function DashboardPage(props: PageProps<"/">) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading dashboard...</div>}>
      <DashboardContent searchParams={props.searchParams} />
    </Suspense>
  );
}

import { Suspense } from "react";
import { connection } from "next/server";
import { getTodayDateISO } from "@/lib/date";
import { loadServerData } from "@/lib/server-query";
import { dashboardService } from "@/server/services/dashboard.service";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParams;
  const dateParam = typeof sp.date === "string" ? sp.date : getTodayDateISO();
  const result = await loadServerData(
    () => dashboardService.getDashboardData({ dateStr: dateParam }),
    "dashboard"
  );

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  return <DashboardClient initialData={result.data} />;
}

export default function DashboardPage(props: PageProps<"/">) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading dashboard...</div>}>
      <DashboardContent searchParams={props.searchParams} />
    </Suspense>
  );
}

import { Suspense } from "react";
import { connection } from "next/server";
import { getTodayDateISO } from "@/lib/date";
import { loadServerData } from "@/lib/server-query";
import { technicianService } from "@/server/services/technician.service";
import { TechniciansClient } from "@/components/technicians/technicians-client";
import { DatabaseUnavailableCard } from "@/components/shared/database-unavailable-card";

async function TechniciansContent() {
  await connection();
  const today = getTodayDateISO();
  const result = await loadServerData(
    () => technicianService.list({ dateStr: today }),
    "technicians"
  );

  if (!result.ok) {
    return (
      <DatabaseUnavailableCard
        hasDatabaseUrl={result.hasDatabaseUrl}
        errorName={result.errorName}
      />
    );
  }

  return <TechniciansClient initialTechnicians={result.data} initialDate={today} />;
}

export default function TechniciansPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading technicians...</div>}>
      <TechniciansContent />
    </Suspense>
  );
}

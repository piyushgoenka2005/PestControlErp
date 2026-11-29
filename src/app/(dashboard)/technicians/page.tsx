import { Suspense } from "react";
import { connection } from "next/server";
import { getTodayDateISO } from "@/lib/date";
import { technicianService } from "@/server/services/technician.service";
import { TechniciansClient } from "@/components/technicians/technicians-client";

async function TechniciansContent() {
  await connection();
  const today = getTodayDateISO();
  const technicians = await technicianService.list({ dateStr: today });

  return <TechniciansClient initialTechnicians={technicians} initialDate={today} />;
}

export default function TechniciansPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading technicians...</div>}>
      <TechniciansContent />
    </Suspense>
  );
}

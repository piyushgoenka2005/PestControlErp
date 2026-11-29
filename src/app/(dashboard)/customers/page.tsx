import { Suspense } from "react";
import { connection } from "next/server";
import { customerService } from "@/server/services/customer.service";
import { CustomersClient } from "@/components/customers/customers-client";

async function CustomersContent() {
  await connection();
  const result = await customerService.list({ page: 1, pageSize: 100 });
  return <CustomersClient initialItems={result.items} initialTotal={result.total} />;
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading customers...</div>}>
      <CustomersContent />
    </Suspense>
  );
}

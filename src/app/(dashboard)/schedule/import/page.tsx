import { Suspense } from "react";
import { connection } from "next/server";
import { importRepo } from "@/server/repositories/import.repo";
import { ExcelImportClient } from "@/components/imports/excel-import-client";

async function ExcelImportContent() {
  await connection();
  const batches = await importRepo.listBatches(25);
  return (
    <ExcelImportClient
      initialBatches={batches.map((b) => ({
        id: b.id,
        fileName: b.fileName,
        sheetName: b.sheetName,
        status: b.status,
        totalRows: b.totalRows,
        importedRows: b.importedRows,
        duplicateRows: b.duplicateRows,
        failedRows: b.failedRows,
        createdAt: b.createdAt.toISOString(),
      }))}
    />
  );
}

export default function ExcelImportPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading Excel import...</div>}>
      <ExcelImportContent />
    </Suspense>
  );
}

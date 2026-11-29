"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Upload,
  XCircle,
} from "lucide-react";
import { formatDisplayDate } from "@/lib/date";
import type {
  MatrixImportPreview,
  MatrixImportResult,
} from "@/server/services/calendar-matrix-import.service";
import type {
  ImportCommitResult,
  ImportPreviewResult,
  ParsedSpreadsheetInfo,
} from "@/server/services/excel-import.service";
import type { ColumnMappingInput } from "@/server/validations/import";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import type { ImportBatchStatus } from "@prisma/client";

export interface ImportBatchItem {
  id: string;
  fileName: string;
  sheetName: string;
  status: ImportBatchStatus;
  totalRows: number;
  importedRows: number;
  duplicateRows: number;
  failedRows: number;
  createdAt: string;
}

const MAPPING_FIELDS: {
  key: keyof ColumnMappingInput;
  label: string;
  required?: boolean;
}[] = [
  { key: "customerName", label: "Customer Name", required: true },
  { key: "address", label: "Site Address", required: true },
  { key: "serviceType", label: "Service Type", required: true },
  { key: "scheduledDate", label: "Scheduled Date", required: true },
  { key: "companyName", label: "Company Name" },
  { key: "customerType", label: "Customer Type (B2B / B2C)" },
  { key: "phone", label: "Contact Phone" },
  { key: "siteName", label: "Site / Property Name" },
  { key: "area", label: "Area / Zone" },
  { key: "propertyType", label: "Property Type" },
  { key: "technicianName", label: "Assigned Technician" },
  { key: "status", label: "Visit Status" },
  { key: "notes", label: "Notes / Remarks" },
];

export function ExcelImportClient({
  initialBatches,
}: {
  initialBatches: ImportBatchItem[];
}) {
  const router = useRouter();
  const [file, setFile] = React.useState<File | null>(null);
  const [inspectData, setInspectData] = React.useState<ParsedSpreadsheetInfo | null>(null);
  const [matrixPreview, setMatrixPreview] = React.useState<MatrixImportPreview | null>(null);
  const [matrixResult, setMatrixResult] = React.useState<MatrixImportResult | null>(null);
  const [matrixServiceType, setMatrixServiceType] = React.useState("General Pest Control");

  const [selectedSheet, setSelectedSheet] = React.useState("");
  const [mapping, setMapping] = React.useState<ColumnMappingInput>({
    customerName: "",
    companyName: "",
    customerType: "",
    phone: "",
    siteName: "",
    address: "",
    area: "",
    propertyType: "",
    serviceType: "",
    scheduledDate: "",
    technicianName: "",
    status: "",
    notes: "",
  });
  const [preview, setPreview] = React.useState<ImportPreviewResult | null>(null);
  const [commitResult, setCommitResult] = React.useState<ImportCommitResult | null>(null);
  const [batches, setBatches] = React.useState<ImportBatchItem[]>(initialBatches);
  const [busy, setBusy] = React.useState<"inspect" | "preview" | "commit" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function inspectFile(targetFile: File, sheetOverride?: string) {
    setError(null);
    setInspectData(null);
    setMatrixPreview(null);
    setMatrixResult(null);
    setPreview(null);
    setCommitResult(null);
    setBusy("inspect");

    try {
      const fd = new FormData();
      fd.append("file", targetFile);
      if (sheetOverride) fd.append("sheetName", sheetOverride);

      const res = await fetch("/api/imports/inspect", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message ?? "Could not inspect spreadsheet");
        return;
      }

      if (json.data?.isCalendarMatrix) {
        const mp = json.data.matrixPreview as MatrixImportPreview;
        setMatrixPreview(mp);
        setSelectedSheet(mp.sheetName);
        return;
      }

      const info = json.data as ParsedSpreadsheetInfo;
      setInspectData(info);
      setSelectedSheet(info.activeSheet);
      setMapping({
        customerName: info.suggestedMapping.customerName ?? "",
        companyName: info.suggestedMapping.companyName ?? "",
        customerType: info.suggestedMapping.customerType ?? "",
        phone: info.suggestedMapping.phone ?? "",
        siteName: info.suggestedMapping.siteName ?? "",
        address: info.suggestedMapping.address ?? "",
        area: info.suggestedMapping.area ?? "",
        propertyType: info.suggestedMapping.propertyType ?? "",
        serviceType: info.suggestedMapping.serviceType ?? "",
        scheduledDate: info.suggestedMapping.scheduledDate ?? "",
        technicianName: info.suggestedMapping.technicianName ?? "",
        status: info.suggestedMapping.status ?? "",
        notes: info.suggestedMapping.notes ?? "",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleCommitMatrix() {
    if (!file) return;
    setError(null);
    setBusy("commit");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("sheetName", selectedSheet);
      fd.append("action", "commit");
      fd.append("serviceType", matrixServiceType);

      const res = await fetch("/api/imports/calendar-matrix", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message ?? "Calendar matrix import failed");
        return;
      }
      setMatrixResult(json.data as MatrixImportResult);

      const listRes = await fetch("/api/imports", { cache: "no-store" });
      const listJson = await listRes.json();
      if (listRes.ok && listJson.success) {
        setBatches(listJson.data);
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleValidatePreview() {
    if (!file) return;
    setError(null);
    setBusy("preview");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("sheetName", selectedSheet);
      fd.append("mapping", JSON.stringify(mapping));

      const res = await fetch("/api/imports/preview", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message ?? "Validation preview failed");
        return;
      }
      setPreview(json.data as ImportPreviewResult);
    } finally {
      setBusy(null);
    }
  }

  async function handleCommitImport() {
    if (!file) return;
    setError(null);
    setBusy("commit");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("sheetName", selectedSheet);
      fd.append("mapping", JSON.stringify(mapping));

      const res = await fetch("/api/imports/commit", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message ?? "Import commit failed");
        return;
      }
      const result = json.data as ImportCommitResult;
      setCommitResult(result);

      const listRes = await fetch("/api/imports", { cache: "no-store" });
      const listJson = await listRes.json();
      if (listRes.ok && listJson.success) {
        setBatches(listJson.data);
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Schedule Excel Import
          </h1>
          <p className="text-sm text-slate-500">
            Supports both your monthly 31-day Calendar Matrix Excel workbooks and flat visit
            spreadsheets.
          </p>
        </div>

        <Button variant="outline" size="sm" render={<Link href="/schedule" />}>
          View Service Schedule
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Step 1: Upload */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-base">1. Upload Spreadsheet (.xlsx, .xls, .csv)</CardTitle>
          <CardDescription>
            Original row values are stored in ImportRow for full audit traceability.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-700 hover:bg-slate-100">
              <Upload className="size-4 text-slate-500" />
              <span>{file ? file.name : "Choose Excel or CSV file..."}</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) {
                    setFile(chosen);
                    void inspectFile(chosen);
                  }
                }}
              />
            </label>

            {busy === "inspect" && (
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <Loader2 className="size-4 animate-spin" /> Inspecting spreadsheet...
              </span>
            )}
          </div>

          {inspectData && (
            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <span>
                Detected rows: <strong>{inspectData.totalRawRows}</strong>
              </span>
              <span>
                Detected columns: <strong>{inspectData.headers.length}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Label htmlFor="sheetName" className="text-xs">
                  Worksheet:
                </Label>
                <select
                  id="sheetName"
                  value={selectedSheet}
                  onChange={(e) => {
                    setSelectedSheet(e.target.value);
                    if (file) void inspectFile(file, e.target.value);
                  }}
                  className="h-7 rounded border border-slate-200 bg-white px-2 text-xs"
                >
                  {inspectData.sheetNames.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Calendar Matrix Detected Flow */}
      {matrixPreview && !matrixResult && (
        <Card className="border-slate-200">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  Calendar Matrix Detected ({matrixPreview.month}/{matrixPreview.year})
                </CardTitle>
                <CardDescription>
                  Multi-branch sites are grouped under one client, phone numbers are extracted,
                  constraints are saved, and rows with no dates create client + site only.
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  value={matrixServiceType}
                  onChange={(e) => setMatrixServiceType(e.target.value)}
                  className="w-48 h-8 bg-white text-xs"
                  placeholder="Default service type"
                />
                <Button onClick={handleCommitMatrix} disabled={busy !== null}>
                  {busy === "commit" && <Loader2 className="size-4 animate-spin" />}
                  Import {matrixPreview.summary.totalVisitsToCreate} Visits & Clients
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <SummaryBox label="Sheet Rows" value={matrixPreview.summary.totalDataRows} />
              <SummaryBox
                label="Unique Clients (Est.)"
                value={matrixPreview.summary.uniqueCustomersEstimate}
                tone="emerald"
              />
              <SummaryBox
                label="Visits to Schedule"
                value={matrixPreview.summary.totalVisitsToCreate}
                tone="emerald"
              />
              <SummaryBox
                label="Clients/Sites Only (0 Dates)"
                value={matrixPreview.summary.clientsSitesOnlyRows}
                tone="amber"
              />
              <SummaryBox
                label="Skipped Rows"
                value={matrixPreview.summary.skippedRows}
                tone="rose"
              />
            </div>

            <div className="max-h-[380px] overflow-auto rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Row</TableHead>
                    <TableHead>Client (Grouped)</TableHead>
                    <TableHead>Site</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead>Technician</TableHead>
                    <TableHead>Dec Days</TableHead>
                    <TableHead>Constraints / Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {matrixPreview.rows.map((r) => (
                    <TableRow key={r.rowNumber}>
                      <TableCell className="text-xs text-slate-500">#{r.rowNumber}</TableCell>
                      <TableCell className="text-xs font-medium">{r.customerName}</TableCell>
                      <TableCell className="text-xs">{r.siteName}</TableCell>
                      <TableCell className="text-xs">{r.phone || "—"}</TableCell>
                      <TableCell className="text-xs">{r.area || "—"}</TableCell>
                      <TableCell className="text-xs">{r.technicianName || "Unassigned"}</TableCell>
                      <TableCell className="text-xs">
                        {r.skipped
                          ? "Skipped"
                          : r.visitDays.length > 0
                            ? r.visitDays.join(", ")
                            : "0 (Client/Site only)"}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 max-w-[220px] truncate">
                        {r.skipReason || r.constraints || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {matrixResult && (
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="size-5" />
              <CardTitle className="text-base">
                Calendar Import Complete — {matrixResult.fileName}
              </CardTitle>
            </div>
            <CardDescription>Batch ID: {matrixResult.batchId}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <SummaryBox label="Clients Created" value={matrixResult.customersCreated} tone="emerald" />
              <SummaryBox label="Sites Created" value={matrixResult.sitesCreated} tone="emerald" />
              <SummaryBox label="Technicians Created" value={matrixResult.techniciansCreated} />
              <SummaryBox label="Visits Created" value={matrixResult.visitsCreated} tone="emerald" />
              <SummaryBox label="Duplicates / Skipped" value={matrixResult.duplicatesSkipped + matrixResult.rowsSkipped} tone="amber" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button render={<Link href="/schedule" />}>View Imported Schedule</Button>
              <Button variant="outline" render={<Link href="/customers" />}>
                Browse Clients
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Flat Spreadsheet Step 2: Column Mapping */}
      {inspectData && (
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">2. Map Spreadsheet Columns to Database Fields</CardTitle>
            <CardDescription>
              Fields marked * are required for every valid row. Blank optional fields remain null.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MAPPING_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1">
                  <Label className="text-xs">
                    {field.label} {field.required ? <span className="text-rose-600">*</span> : null}
                  </Label>
                  <select
                    value={mapping[field.key] ?? ""}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    <option value="">-- Not mapped --</option>
                    {inspectData.headers.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button
                onClick={handleValidatePreview}
                disabled={
                  busy !== null ||
                  !mapping.customerName ||
                  !mapping.address ||
                  !mapping.serviceType ||
                  !mapping.scheduledDate
                }
              >
                {busy === "preview" && <Loader2 className="size-4 animate-spin" />}
                Validate & Preview Import
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Flat Spreadsheet Step 3 */}
      {preview && !commitResult && (
        <Card className="border-slate-200">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">3. Validation & Duplicate Detection Preview</CardTitle>
                <CardDescription>
                  Review rejected rows and duplicates before committing to MongoDB.
                </CardDescription>
              </div>
              <Button
                onClick={handleCommitImport}
                disabled={busy !== null || preview.summary.validRows === 0}
              >
                {busy === "commit" && <Loader2 className="size-4 animate-spin" />}
                Import {preview.summary.validRows} Valid Row
                {preview.summary.validRows === 1 ? "" : "s"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <SummaryBox label="Total Rows" value={preview.summary.totalRows} />
              <SummaryBox
                label="Ready to Import"
                value={preview.summary.validRows}
                tone="emerald"
              />
              <SummaryBox
                label="Duplicates Skipped"
                value={preview.summary.duplicateRows}
                tone="amber"
              />
              <SummaryBox
                label="Invalid Rows"
                value={preview.summary.invalidRows}
                tone="rose"
              />
            </div>

            <div className="max-h-[400px] overflow-auto rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Row</TableHead>
                    <TableHead>Validation</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Service Type</TableHead>
                    <TableHead>Scheduled Date</TableHead>
                    <TableHead>Technician</TableHead>
                    <TableHead>Reason / Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.rows.map((r) => (
                    <TableRow key={r.rowNumber}>
                      <TableCell className="text-xs text-slate-500">#{r.rowNumber}</TableCell>
                      <TableCell>
                        {r.status === "VALID" && (
                          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Valid
                          </Badge>
                        )}
                        {r.status === "DUPLICATE" && (
                          <Badge className="bg-amber-50 text-amber-700 border border-amber-200">
                            Duplicate
                          </Badge>
                        )}
                        {r.status === "INVALID" && (
                          <Badge className="bg-rose-50 text-rose-700 border border-rose-200">
                            Invalid
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {r.normalized?.customerName ||
                          String(r.rawData[mapping.customerName] ?? "—")}
                      </TableCell>
                      <TableCell className="text-xs">
                        {r.normalized?.serviceType ||
                          String(r.rawData[mapping.serviceType] ?? "—")}
                      </TableCell>
                      <TableCell className="text-xs">
                        {r.normalized?.scheduledDate ||
                          String(r.rawData[mapping.scheduledDate] ?? "—")}
                      </TableCell>
                      <TableCell className="text-xs">
                        {r.normalized?.technicianName || "Unassigned"}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {r.errorReason || "Validated"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Flat Spreadsheet Step 4 */}
      {commitResult && (
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="size-5" />
              <CardTitle className="text-base">Import Complete — {commitResult.fileName}</CardTitle>
            </div>
            <CardDescription>
              Batch ID: {commitResult.batchId} · Worksheet: {commitResult.sheetName}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <SummaryBox label="Total Rows" value={commitResult.summary.totalRows} />
              <SummaryBox
                label="Successful Imports"
                value={commitResult.summary.importedRows}
                tone="emerald"
              />
              <SummaryBox
                label="Duplicates"
                value={commitResult.summary.duplicateRows}
                tone="amber"
              />
              <SummaryBox
                label="Failed / Rejected"
                value={commitResult.summary.failedRows}
                tone="rose"
              />
            </div>

            {commitResult.invalidRows.length > 0 && (
              <div className="rounded-lg border border-rose-200 bg-white p-3 space-y-2">
                <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5">
                  <XCircle className="size-4" />
                  Rejected Rows ({commitResult.invalidRows.length})
                </p>
                <ul className="space-y-1 text-xs text-slate-700">
                  {commitResult.invalidRows.map((row) => (
                    <li key={row.rowNumber}>
                      <strong>Row #{row.rowNumber}:</strong> {row.errorReason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {commitResult.duplicateRows.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-white p-3 space-y-2">
                <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
                  <AlertTriangle className="size-4" />
                  Duplicate Rows Skipped ({commitResult.duplicateRows.length})
                </p>
                <ul className="space-y-1 text-xs text-slate-700">
                  {commitResult.duplicateRows.map((row) => (
                    <li key={row.rowNumber}>
                      <strong>Row #{row.rowNumber}:</strong> {row.errorReason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button render={<Link href="/schedule" />}>View Imported Schedule</Button>
              <Button variant="outline" render={<Link href="/customers" />}>
                Browse Customers
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Batch History */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-base">Import History</CardTitle>
          <CardDescription>Audit log of previous spreadsheet uploads</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {batches.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <FileSpreadsheet className="size-8 text-slate-300" />
              <p className="text-xs text-slate-500">No Excel imports recorded yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>File</TableHead>
                    <TableHead>Worksheet</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Imported</TableHead>
                    <TableHead>Duplicates</TableHead>
                    <TableHead>Failed</TableHead>
                    <TableHead>Uploaded</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batches.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium text-slate-900">{b.fileName}</TableCell>
                      <TableCell className="text-slate-600">{b.sheetName}</TableCell>
                      <TableCell>{b.totalRows}</TableCell>
                      <TableCell className="text-emerald-700 font-medium">
                        {b.importedRows}
                      </TableCell>
                      <TableCell className="text-amber-700">{b.duplicateRows}</TableCell>
                      <TableCell className="text-rose-700">{b.failedRows}</TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDisplayDate(b.createdAt)}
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

function SummaryBox({
  label,
  value,
  tone = "slate",
}: {
  label: string;
  value: number;
  tone?: "slate" | "emerald" | "amber" | "rose";
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : tone === "amber"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : tone === "rose"
          ? "border-rose-200 bg-rose-50 text-rose-900"
          : "border-slate-200 bg-white text-slate-900";

  return (
    <div className={`rounded-lg border p-3 ${toneClass}`}>
      <div className="text-xs opacity-75">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}

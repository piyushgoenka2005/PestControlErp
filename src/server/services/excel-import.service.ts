import crypto from "crypto";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { formatDateISO } from "@/lib/date";
import { defaultReminderForCustomerType } from "@/modules/customers/constants";
import type { ColumnMappingInput } from "@/server/validations/import";
import type { CustomerType, PropertyType, VisitStatus } from "@prisma/client";

export interface ParsedSpreadsheetInfo {
  fileName: string;
  fileSize: number;
  sheetNames: string[];
  activeSheet: string;
  headers: string[];
  sampleRows: Record<string, unknown>[];
  totalRawRows: number;
  suggestedMapping: Partial<ColumnMappingInput>;
}

export interface EvaluatedImportRow {
  rowNumber: number;
  rawData: Record<string, unknown>;
  status: "VALID" | "DUPLICATE" | "INVALID";
  errorReason: string | null;
  rowHash: string;
  normalized: {
    customerName: string;
    companyName: string | null;
    customerType: CustomerType;
    phone: string | null;
    siteName: string;
    address: string;
    area: string | null;
    propertyType: PropertyType;
    serviceType: string;
    scheduledDate: string; // YYYY-MM-DD
    technicianName: string | null;
    visitStatus: VisitStatus;
    notes: string | null;
  } | null;
}

export interface ImportPreviewResult {
  fileName: string;
  fileSize: number;
  sheetName: string;
  headers: string[];
  mapping: ColumnMappingInput;
  summary: {
    totalRows: number;
    validRows: number;
    duplicateRows: number;
    invalidRows: number;
  };
  rows: EvaluatedImportRow[];
}

export interface ImportCommitResult {
  batchId: string;
  fileName: string;
  sheetName: string;
  summary: {
    totalRows: number;
    importedRows: number;
    duplicateRows: number;
    failedRows: number;
  };
  invalidRows: { rowNumber: number; errorReason: string; rawData: Record<string, unknown> }[];
  duplicateRows: { rowNumber: number; errorReason: string; rawData: Record<string, unknown> }[];
}

function readCell(row: Record<string, unknown>, column?: string): string {
  if (!column) return "";
  const val = row[column];
  if (val === null || val === undefined) return "";
  if (val instanceof Date) return formatDateISO(val);
  return String(val).trim();
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function suggestMapping(headers: string[]): Partial<ColumnMappingInput> {
  const find = (candidates: string[]): string => {
    for (const candidate of candidates) {
      const exact = headers.find((h) => normalizeHeader(h) === candidate);
      if (exact) return exact;
    }
    for (const candidate of candidates) {
      const partial = headers.find((h) => normalizeHeader(h).includes(candidate));
      if (partial) return partial;
    }
    return "";
  };

  return {
    customerName: find(["customername", "clientname", "customer", "client", "name", "partyname"]),
    companyName: find(["companyname", "company", "organization", "firm", "businessname"]),
    customerType: find(["customertype", "type", "segment", "category", "b2bb2c"]),
    phone: find(["contactnumber", "phonenumber", "phone", "mobile", "contact", "tel", "whatsapp"]),
    siteName: find(["sitename", "site", "propertyname", "property", "branch", "locationname"]),
    address: find(["address", "siteaddress", "fulladdress", "street", "location"]),
    area: find(["area", "zone", "locality", "region", "sector", "suburb"]),
    propertyType: find(["propertytype", "premisetype", "buildingtype"]),
    serviceType: find(["servicetype", "service", "treatment", "pesttype", "worktype"]),
    scheduledDate: find(["scheduleddate", "servicedate", "visitdate", "date", "dueon"]),
    technicianName: find(["technicianname", "technician", "assignedto", "staff", "tech", "operator"]),
    status: find(["status", "visitstatus", "state"]),
    notes: find(["notes", "remarks", "comment", "comments", "instructions"]),
  };
}

function parseSpreadsheetDate(raw: unknown): Date | null {
  if (raw === null || raw === undefined || raw === "") return null;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return new Date(Date.UTC(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate()));
  }

  if (typeof raw === "number" && Number.isFinite(raw)) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y >= 2000 && parsed.y <= 2100) {
      return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d));
    }
    return null;
  }

  const text = String(raw).trim();
  if (!text) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
      return dt;
    }
    return null;
  }

  // DD/MM/YYYY or DD-MM-YYYY (common in regional Excel sheets)
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/.exec(text);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;

    // Default DD/MM/YYYY unless second > 12 (MM/DD/YYYY)
    const day = second > 12 ? second : first;
    const month = second > 12 ? first : second;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day) {
      return dt;
    }
    return null;
  }

  const fallback = new Date(text);
  if (!Number.isNaN(fallback.getTime())) {
    return new Date(
      Date.UTC(fallback.getUTCFullYear(), fallback.getUTCMonth(), fallback.getUTCDate())
    );
  }
  return null;
}

function normalizeCustomerType(rawType: string, companyName: string | null): CustomerType {
  const upper = rawType.toUpperCase();
  if (upper.includes("B2B") || upper.includes("COMM") || upper.includes("CORP")) return "B2B";
  if (upper.includes("B2C") || upper.includes("RES") || upper.includes("HOME")) return "B2C";
  return companyName ? "B2B" : "B2C";
}

function normalizePropertyType(raw: string, customerType: CustomerType): PropertyType {
  const upper = raw.toUpperCase();
  if (upper.includes("WAREHOUSE")) return "WAREHOUSE";
  if (upper.includes("RESTAURANT") || upper.includes("CAFE") || upper.includes("HOTEL")) {
    return upper.includes("HOTEL") ? "HOSPITALITY" : "RESTAURANT";
  }
  if (upper.includes("OFFICE")) return "OFFICE";
  if (upper.includes("INDUS") || upper.includes("FACTORY")) return "INDUSTRIAL";
  if (upper.includes("RETAIL") || upper.includes("SHOP")) return "RETAIL";
  if (upper.includes("COMM")) return "COMMERCIAL";
  if (upper.includes("RES")) return "RESIDENTIAL";
  return customerType === "B2B" ? "COMMERCIAL" : "RESIDENTIAL";
}

function normalizeVisitStatus(raw: string, hasTechnician: boolean): VisitStatus {
  const upper = raw.toUpperCase().replace(/\s+/g, "_");
  if (upper === "COMPLETED" || upper === "DONE") return "COMPLETED";
  if (upper === "CANCELLED" || upper === "CANCELED") return "CANCELLED";
  if (upper === "INCOMPLETE" || upper === "PENDING_CARRY" || upper === "MISSED") {
    return "INCOMPLETE";
  }
  if (upper === "IN_PROGRESS" || upper === "ONGOING") return "IN_PROGRESS";
  if (upper === "ASSIGNED") return "ASSIGNED";
  return hasTechnician ? "ASSIGNED" : "SCHEDULED";
}

function buildRowHash(parts: {
  customerName: string;
  companyName: string | null;
  address: string;
  serviceType: string;
  scheduledDate: string;
}): string {
  const canonical = [
    parts.customerName.toLowerCase().trim(),
    (parts.companyName ?? "").toLowerCase().trim(),
    parts.address.toLowerCase().replace(/\s+/g, " ").trim(),
    parts.serviceType.toLowerCase().trim(),
    parts.scheduledDate,
  ].join("|");
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

function extractSheetRows(buffer: Buffer, requestedSheet?: string) {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  if (workbook.SheetNames.length === 0) {
    throw new AppError("Uploaded spreadsheet contains no worksheets", 400, "EMPTY_WORKBOOK");
  }

  const activeSheet =
    requestedSheet && workbook.SheetNames.includes(requestedSheet)
      ? requestedSheet
      : workbook.SheetNames[0];

  const worksheet = workbook.Sheets[activeSheet];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: "",
    raw: true,
  });

  const headerSet = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!key.startsWith("__EMPTY")) {
        headerSet.add(key);
      } else if (row[key] !== "") {
        headerSet.add(key);
      }
    }
  }

  const headers = Array.from(headerSet);
  return {
    sheetNames: workbook.SheetNames,
    activeSheet,
    headers,
    rows,
  };
}

export const excelImportService = {
  inspectBuffer(
    buffer: Buffer,
    fileName: string,
    fileSize: number,
    requestedSheet?: string
  ): ParsedSpreadsheetInfo {
    const { sheetNames, activeSheet, headers, rows } = extractSheetRows(buffer, requestedSheet);

    return {
      fileName,
      fileSize,
      sheetNames,
      activeSheet,
      headers,
      sampleRows: rows.slice(0, 8),
      totalRawRows: rows.length,
      suggestedMapping: suggestMapping(headers),
    };
  },

  async previewImport(params: {
    buffer: Buffer;
    fileName: string;
    fileSize: number;
    sheetName?: string;
    mapping: ColumnMappingInput;
  }): Promise<ImportPreviewResult> {
    const { activeSheet, headers, rows } = extractSheetRows(params.buffer, params.sheetName);

    const evaluated: EvaluatedImportRow[] = [];
    const seenHashes = new Set<string>();
    const candidateHashes: string[] = [];

    // First pass: validate structure and format without inventing missing values
    for (let idx = 0; idx < rows.length; idx += 1) {
      const row = rows[idx];
      const rowNumber = idx + 2; // 1-indexed header row + 1

      const customerName = readCell(row, params.mapping.customerName);
      const companyName = readCell(row, params.mapping.companyName) || null;
      const rawCustomerType = readCell(row, params.mapping.customerType);
      const phone = readCell(row, params.mapping.phone) || null;
      const siteName = readCell(row, params.mapping.siteName) || "Primary Site";
      const address = readCell(row, params.mapping.address);
      const area = readCell(row, params.mapping.area) || null;
      const rawPropertyType = readCell(row, params.mapping.propertyType);
      const serviceType = readCell(row, params.mapping.serviceType);
      const rawDate = row[params.mapping.scheduledDate];
      const technicianName = readCell(row, params.mapping.technicianName) || null;
      const rawStatus = readCell(row, params.mapping.status);
      const notes = readCell(row, params.mapping.notes) || null;

      const missingErrors: string[] = [];
      if (!customerName) missingErrors.push("Missing customer name");
      if (!address) missingErrors.push("Missing site address");
      if (!serviceType) missingErrors.push("Missing service type");

      const parsedDate = parseSpreadsheetDate(rawDate);
      if (!parsedDate) {
        missingErrors.push(
          `Invalid or missing scheduled date (${String(rawDate ?? "").trim() || "empty"})`
        );
      }

      if (missingErrors.length > 0 || !parsedDate) {
        evaluated.push({
          rowNumber,
          rawData: row,
          status: "INVALID",
          errorReason: missingErrors.join("; "),
          rowHash: crypto
            .createHash("sha256")
            .update(`invalid:${rowNumber}:${JSON.stringify(row)}`)
            .digest("hex"),
          normalized: null,
        });
        continue;
      }

      const scheduledDateIso = formatDateISO(parsedDate);
      const customerType = normalizeCustomerType(rawCustomerType, companyName);
      const propertyType = normalizePropertyType(rawPropertyType, customerType);
      const visitStatus = normalizeVisitStatus(rawStatus, Boolean(technicianName));

      const rowHash = buildRowHash({
        customerName,
        companyName,
        address,
        serviceType,
        scheduledDate: scheduledDateIso,
      });

      if (seenHashes.has(rowHash)) {
        evaluated.push({
          rowNumber,
          rawData: row,
          status: "DUPLICATE",
          errorReason: "Duplicate record within uploaded spreadsheet",
          rowHash,
          normalized: null,
        });
        continue;
      }

      seenHashes.add(rowHash);
      candidateHashes.push(rowHash);

      evaluated.push({
        rowNumber,
        rawData: row,
        status: "VALID",
        errorReason: null,
        rowHash,
        normalized: {
          customerName,
          companyName,
          customerType,
          phone,
          siteName,
          address,
          area,
          propertyType,
          serviceType,
          scheduledDate: scheduledDateIso,
          technicianName,
          visitStatus,
          notes,
        },
      });
    }

    // Second pass: check duplicates already persisted in PostgreSQL
    if (candidateHashes.length > 0) {
      const existingVisits = await prisma.serviceVisit.findMany({
        where: { dedupeKey: { in: candidateHashes } },
        select: { dedupeKey: true },
      });
      const existingSet = new Set(existingVisits.map((v) => v.dedupeKey));

      for (const item of evaluated) {
        if (item.status === "VALID" && existingSet.has(item.rowHash)) {
          item.status = "DUPLICATE";
          item.errorReason = "Matching service visit already exists in database";
          item.normalized = null;
        }
      }
    }

    const validRows = evaluated.filter((r) => r.status === "VALID").length;
    const duplicateRows = evaluated.filter((r) => r.status === "DUPLICATE").length;
    const invalidRows = evaluated.filter((r) => r.status === "INVALID").length;

    return {
      fileName: params.fileName,
      fileSize: params.fileSize,
      sheetName: activeSheet,
      headers,
      mapping: params.mapping,
      summary: {
        totalRows: evaluated.length,
        validRows,
        duplicateRows,
        invalidRows,
      },
      rows: evaluated,
    };
  },

  async commitImport(params: {
    buffer: Buffer;
    fileName: string;
    fileSize: number;
    sheetName?: string;
    mapping: ColumnMappingInput;
    uploadedById?: string;
  }): Promise<ImportCommitResult> {
    const preview = await this.previewImport(params);

    if (preview.summary.totalRows === 0) {
      throw new AppError("The selected worksheet has no data rows to import", 400, "NO_ROWS");
    }

    return prisma.$transaction(
      async (tx) => {
        const batch = await tx.importBatch.create({
          data: {
            fileName: preview.fileName,
            fileSize: preview.fileSize,
            sheetName: preview.sheetName,
            uploadedById: params.uploadedById ?? null,
            status: "PREVIEWED",
            detectedColumns: preview.headers,
            columnMapping: preview.mapping,
            totalRows: preview.summary.totalRows,
          },
        });

        let importedCount = 0;
        let duplicateCount = 0;
        let failedCount = 0;

        const invalidRows: ImportCommitResult["invalidRows"] = [];
        const duplicateRows: ImportCommitResult["duplicateRows"] = [];

        // Cache lookups inside transaction for 140+ row speed
        const customerCache = new Map<string, { id: string; reminderEnabled: boolean }>();
        const siteCache = new Map<string, string>();
        const techCache = new Map<string, string>();

        for (const row of preview.rows) {
          if (row.status === "INVALID" || !row.normalized) {
            failedCount += 1;
            const reason = row.errorReason ?? "Invalid row";
            invalidRows.push({ rowNumber: row.rowNumber, errorReason: reason, rawData: row.rawData });
            await tx.importRow.create({
              data: {
                batchId: batch.id,
                rowNumber: row.rowNumber,
                rawData: row.rawData as object,
                status: "INVALID",
                errorReason: reason,
                rowHash: row.rowHash,
              },
            });
            continue;
          }

          if (row.status === "DUPLICATE") {
            duplicateCount += 1;
            const reason = row.errorReason ?? "Duplicate row";
            duplicateRows.push({
              rowNumber: row.rowNumber,
              errorReason: reason,
              rawData: row.rawData,
            });
            await tx.importRow.create({
              data: {
                batchId: batch.id,
                rowNumber: row.rowNumber,
                rawData: row.rawData as object,
                normalizedData: row.normalized as object,
                status: "DUPLICATE",
                errorReason: reason,
                rowHash: row.rowHash,
              },
            });
            continue;
          }

          const n = row.normalized;
          const customerKey = `${n.customerName.toLowerCase()}|${(n.companyName ?? "").toLowerCase()}`;

          let customer = customerCache.get(customerKey);
          if (!customer) {
            const existingCustomer = await tx.customer.findFirst({
              where: {
                deletedAt: null,
                name: { equals: n.customerName, mode: "insensitive" },
                ...(n.companyName
                  ? { companyName: { equals: n.companyName, mode: "insensitive" } }
                  : {}),
              },
              select: { id: true, reminderEnabled: true, phone: true },
            });

            if (existingCustomer) {
              if (!existingCustomer.phone && n.phone) {
                await tx.customer.update({
                  where: { id: existingCustomer.id },
                  data: { phone: n.phone },
                });
              }
              customer = {
                id: existingCustomer.id,
                reminderEnabled: existingCustomer.reminderEnabled,
              };
            } else {
              const createdCustomer = await tx.customer.create({
                data: {
                  type: n.customerType,
                  name: n.customerName,
                  companyName: n.companyName,
                  phone: n.phone,
                  reminderEnabled: defaultReminderForCustomerType(n.customerType),
                  isActive: true,
                },
                select: { id: true, reminderEnabled: true },
              });
              customer = createdCustomer;
            }
            customerCache.set(customerKey, customer);
          }

          const siteKey = `${customer.id}|${n.siteName.toLowerCase()}|${n.address.toLowerCase()}`;
          let siteId = siteCache.get(siteKey);
          if (!siteId) {
            const existingSite = await tx.customerSite.findFirst({
              where: {
                customerId: customer.id,
                deletedAt: null,
                OR: [
                  { siteName: { equals: n.siteName, mode: "insensitive" } },
                  { address: { equals: n.address, mode: "insensitive" } },
                ],
              },
              select: { id: true },
            });

            if (existingSite) {
              siteId = existingSite.id;
            } else {
              // Ensure unique siteName per customer
              const siteNameCollision = await tx.customerSite.findFirst({
                where: {
                  customerId: customer.id,
                  siteName: { equals: n.siteName, mode: "insensitive" },
                },
                select: { id: true },
              });

              const finalSiteName = siteNameCollision
                ? `${n.siteName} (${n.area ?? `Row ${row.rowNumber}`})`
                : n.siteName;

              const createdSite = await tx.customerSite.create({
                data: {
                  customerId: customer.id,
                  siteName: finalSiteName,
                  address: n.address,
                  area: n.area,
                  propertyType: n.propertyType,
                  isActive: true,
                },
                select: { id: true },
              });
              siteId = createdSite.id;
            }
            siteCache.set(siteKey, siteId);
          }

          let technicianId: string | null = null;
          if (n.technicianName) {
            const techKey = n.technicianName.toLowerCase();
            technicianId = techCache.get(techKey) ?? null;
            if (!technicianId) {
              const existingTech = await tx.technician.findFirst({
                where: { name: { equals: n.technicianName, mode: "insensitive" } },
                select: { id: true },
              });
              if (existingTech) {
                technicianId = existingTech.id;
              } else {
                const createdTech = await tx.technician.create({
                  data: {
                    name: n.technicianName,
                    phone: null, // Never invent missing technician phone
                    availabilityStatus: "AVAILABLE",
                    isActive: true,
                  },
                  select: { id: true },
                });
                technicianId = createdTech.id;
              }
              techCache.set(techKey, technicianId);
            }
          }

          const importRow = await tx.importRow.create({
            data: {
              batchId: batch.id,
              rowNumber: row.rowNumber,
              rawData: row.rawData as object,
              normalizedData: n as object,
              status: "IMPORTED",
              rowHash: row.rowHash,
              createdCustomerId: customer.id,
              createdSiteId: siteId,
            },
          });

          const scheduledDate = new Date(`${n.scheduledDate}T00:00:00.000Z`);
          const visit = await tx.serviceVisit.create({
            data: {
              customerId: customer.id,
              siteId,
              serviceType: n.serviceType,
              originalScheduledDate: scheduledDate,
              scheduledDate,
              status: n.visitStatus,
              priority: "NORMAL",
              adminNotes: n.notes,
              reminderScheduled: customer.reminderEnabled,
              source: "EXCEL_IMPORT",
              importBatchId: batch.id,
              importRowId: importRow.id,
              dedupeKey: row.rowHash,
              ...(n.visitStatus === "COMPLETED" ? { completedAt: new Date() } : {}),
              ...(n.visitStatus === "CANCELLED" ? { cancelledAt: new Date() } : {}),
            },
          });

          if (technicianId) {
            await tx.technicianAssignment.create({
              data: {
                visitId: visit.id,
                technicianId,
                assignedById: params.uploadedById ?? null,
                isCurrent: true,
              },
            });
          }

          importedCount += 1;
        }

        const batchStatus =
          importedCount === 0 && failedCount > 0
            ? "FAILED"
            : failedCount > 0 || duplicateCount > 0
              ? "PARTIAL"
              : "COMPLETED";

        await tx.importBatch.update({
          where: { id: batch.id },
          data: {
            status: batchStatus,
            importedRows: importedCount,
            duplicateRows: duplicateCount,
            failedRows: failedCount,
          },
        });

        return {
          batchId: batch.id,
          fileName: preview.fileName,
          sheetName: preview.sheetName,
          summary: {
            totalRows: preview.summary.totalRows,
            importedRows: importedCount,
            duplicateRows: duplicateCount,
            failedRows: failedCount,
          },
          invalidRows,
          duplicateRows,
        };
      },
      { timeout: 60000 }
    );
  },
};

import crypto from "crypto";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { formatDateISO } from "@/lib/date";
import { defaultReminderForCustomerType } from "@/modules/customers/constants";

export interface MatrixRowPreview {
  rowNumber: number;
  srNo: string;
  rawSiteName: string;
  customerName: string;
  siteName: string;
  phone: string | null;
  area: string | null;
  technicianName: string | null;
  preferredTime: string | null;
  constraints: string | null;
  visitDays: number[];
  skipped: boolean;
  skipReason: string | null;
}

export interface MatrixImportPreview {
  fileName: string;
  fileSize: number;
  sheetName: string;
  year: number;
  month: number;
  serviceType: string;
  summary: {
    totalDataRows: number;
    skippedRows: number;
    clientsSitesOnlyRows: number;
    rowsWithVisits: number;
    uniqueCustomersEstimate: number;
    totalVisitsToCreate: number;
  };
  rows: MatrixRowPreview[];
}

export interface MatrixImportResult {
  batchId: string;
  fileName: string;
  year: number;
  month: number;
  customersCreated: number;
  sitesCreated: number;
  techniciansCreated: number;
  visitsCreated: number;
  duplicatesSkipped: number;
  rowsSkipped: number;
}

const SKIP_EXACT_PATTERNS = [/wow\s*momo.*stores/i];

const MULTI_BRANCH_BRANDS: {
  pattern: RegExp;
  customerName: string;
  stripPrefix: RegExp;
}[] = [
  {
    pattern: /^ambuja\b/i,
    customerName: "Ambuja Group",
    stripPrefix: /^ambuja\s*/i,
  },
  {
    pattern: /^banchharam\s+food\s+products/i,
    customerName: "Banchharam Food Products Pvt Ltd",
    stripPrefix: /^banchharam\s+food\s+products\s+pvt\.?\s*ltd\.?\s*/i,
  },
  {
    pattern: /^bean\s*stop\b/i,
    customerName: "Bean Stop",
    stripPrefix: /^bean\s*stop\s*/i,
  },
  {
    pattern: /^calcutta\s+club\b/i,
    customerName: "Calcutta Club",
    stripPrefix: /^calcutta\s+club\s*/i,
  },
  {
    pattern: /^devaloke\b/i,
    customerName: "Devaloke",
    stripPrefix: /^devaloke\s*/i,
  },
  {
    pattern: /^hitachi\b/i,
    customerName: "Hitachi Cash Management Services Pvt Ltd",
    stripPrefix: /^hitachi(\s+cash\s+management\s+services\s+pvt\.?\s*ltd\.?)?\s*/i,
  },
  {
    pattern: /^indismart\b/i,
    customerName: "Indismart",
    stripPrefix: /^indismart\s*/i,
  },
  {
    pattern: /^jt\s+steel\b/i,
    customerName: "JT Steel",
    stripPrefix: /^jt\s+steel\s*/i,
  },
  {
    pattern: /^kail\s+limited\b/i,
    customerName: "Kail Limited",
    stripPrefix: /^kail\s+limited\s*/i,
  },
  {
    pattern: /^laopala\s+rg\s+limited\b/i,
    customerName: "Laopala RG Limited",
    stripPrefix: /^laopala\s+rg\s+limited\s*/i,
  },
  {
    pattern: /^ma?c?k?nil\b/i,
    customerName: "Macnil",
    stripPrefix: /^ma?c?k?nil\s*/i,
  },
  {
    pattern: /^mani\s+pushpak\b/i,
    customerName: "Mani Pushpak",
    stripPrefix: /^mani\s+pushpak\s*/i,
  },
  {
    pattern: /^p\.?\s*c\.?\s*chandra\b/i,
    customerName: "P.C. Chandra Jewellers",
    stripPrefix: /^p\.?\s*c\.?\s*chandra(\s+jewellers)?\s*/i,
  },
  {
    pattern: /^rishi\s+ventoso\b/i,
    customerName: "Rishi Ventoso (Rishinox Buildwell JLL)",
    stripPrefix: /^rishi\s+ventoso\s*(\([^)]*\))?\s*/i,
  },
  {
    pattern: /^s\s*&\s*a\s*space\s*care/i,
    customerName: "S & A Space Care Pvt. Ltd.",
    stripPrefix: /^s\s*&\s*a\s*space\s*care\s*pvt\.?\s*ltd\.?\s*/i,
  },
  {
    pattern: /^sreeram\s+arcade\b/i,
    customerName: "Sreeram Arcade Esplanade",
    stripPrefix: /^sreeram\s+arcade\s+esplaned\s*/i,
  },
  {
    pattern: /^sunrise\s+symphony\b/i,
    customerName: "Sunrise Symphony",
    stripPrefix: /^sunrise\s+symphony\s*/i,
  },
  {
    pattern: /^too?ff?y\s+house\b/i,
    customerName: "Toffy House",
    stripPrefix: /^too?ff?y\s+house\s*/i,
  },
  {
    pattern: /^trio\s+trends?\b/i,
    customerName: "Trio Trends",
    stripPrefix: /^trio\s+trends?\s*/i,
  },
  {
    pattern: /^yamai\s+fashion\b/i,
    customerName: "Yamai Fashion",
    stripPrefix: /^yamai\s+fashion\s*/i,
  },
];

function normalizeArea(raw: string): string | null {
  const trimmed = raw.trim().replace(/\.+$/, "");
  if (!trimmed || /^\d+$/.test(trimmed)) return null;
  if (/^salt\s*lake$/i.test(trimmed)) return "Salt Lake";
  if (/^new\s*town$/i.test(trimmed)) return "New Town";
  if (/^espalande$/i.test(trimmed)) return "Esplanade";
  if (/^chowrenghee$/i.test(trimmed)) return "Chowringhee";
  if (/^tollygunj$/i.test(trimmed)) return "Tollygunge";
  if (/^ballygunj$/i.test(trimmed)) return "Ballygunge";
  return trimmed;
}

function normalizeTechnicianName(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^shambhu$/i.test(trimmed)) return "Shambhu";
  if (/^sohel$/i.test(trimmed)) return "Sohel";
  if (/^sh?ar[ae]?shib$/i.test(trimmed)) return "Sarashib";
  return trimmed
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function extractPhonesAndConstraints(
  rawText: string,
  timeCol: string,
  dayMarkers: string[]
): {
  cleanedName: string;
  phone: string | null;
  constraints: string | null;
} {
  const phones: string[] = [];
  const phoneRegex = /(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})/g;
  let match: RegExpExecArray | null;
  while ((match = phoneRegex.exec(rawText)) !== null) {
    phones.push(match[1].replace(/[\s-]+/g, ""));
  }

  let withoutPhones = rawText.replace(
    /\(\s*(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\s*\)/g,
    " "
  );
  withoutPhones = withoutPhones.replace(
    /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/g,
    " "
  );

  const constraintParts: string[] = [];
  const constraintPatterns: RegExp[] = [
    /\(([^)]*(?:only|every|saturday|sunday|monday|tuesday|wednesday|thursday|friday|night|day|quaterly|yearly|bedbug|termite|hold|call)[^)]*)\)/gi,
    /(?:^|[\s-])((?:1st|2nd|3rd|4th)\s*(?:and\s*(?:1st|2nd|3rd|4th)\s*)?(?:saturday|sunday|monday|tuesday|wednesday|thursday|friday)[^)]*)/gi,
    /\b(only\s+(?:saturday|sunday|monday|tuesday|wednesday|thursday|friday)[^)]*)/gi,
    /\b(every\s+(?:saturday|sunday|monday|tuesday|wednesday|thursday|friday)[^)]*)/gi,
    /\b(to\s+call[^-]*)/gi,
    /\b(rs\.?\s*\d+[^,)]*)/gi,
    /\b(\d+\s*per\s*service[^,)]*)/gi,
    /\b(service\s+on\s+hold[^)]*)/gi,
  ];

  let cleaned = withoutPhones;
  for (const pat of constraintPatterns) {
    cleaned = cleaned.replace(pat, (full) => {
      const text = full.replace(/^[(\s-]+|[)\s-]+$/g, "").trim();
      if (text) constraintParts.push(text);
      return " ";
    });
  }

  if (/\bNIGHT\b/i.test(rawText) && !constraintParts.some((c) => /night/i.test(c))) {
    constraintParts.push("Night shift");
  }
  if (timeCol.trim()) {
    constraintParts.push(`Preferred time: ${timeCol.trim()}`);
  }
  if (phones.length > 1) {
    constraintParts.push(`Alt phones: ${phones.slice(1).join(", ")}`);
  }
  if (dayMarkers.some((m) => /night/i.test(m))) {
    constraintParts.push("Calendar marked: Night");
  } else if (dayMarkers.some((m) => /^day$/i.test(m))) {
    constraintParts.push("Calendar marked: Day");
  }

  // Also preserve full raw name inside constraints if significant detail was stripped
  cleaned = cleaned
    .replace(/\(\s*\)/g, " ")
    .replace(/\s*-\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) cleaned = rawText.trim();

  // Keep raw text in constraints when extra notes exist beyond the cleaned name
  if (rawText.trim() !== cleaned && rawText.trim().length > cleaned.length + 3) {
    constraintParts.push(`Excel note: ${rawText.trim()}`);
  }

  const dedupedConstraints = Array.from(new Set(constraintParts.filter(Boolean)));
  return {
    cleanedName: cleaned,
    phone: phones[0] ?? null,
    constraints: dedupedConstraints.length > 0 ? dedupedConstraints.join(" | ") : null,
  };
}

function resolveCustomerAndSite(rawSiteName: string, cleanedName: string): {
  customerName: string;
  siteName: string;
} {
  for (const brand of MULTI_BRANCH_BRANDS) {
    if (brand.pattern.test(rawSiteName) || brand.pattern.test(cleanedName)) {
      let branch = cleanedName.replace(brand.stripPrefix, "").trim();
      branch = branch.replace(/^[(\-–:\s]+|[)\-–:\s]+$/g, "").trim();
      const siteName = branch ? `${brand.customerName} - ${branch}` : brand.customerName;
      return { customerName: brand.customerName, siteName };
    }
  }
  return { customerName: cleanedName, siteName: cleanedName };
}

function detectCalendarYearMonth(row0: unknown[]): { year: number; month: number } {
  const firstCell = row0[0];
  if (firstCell instanceof Date && !Number.isNaN(firstCell.getTime())) {
    // Excel IST midnight serials often convert to UTC previous day 18:30Z
    const shifted = new Date(firstCell.getTime() + 6 * 60 * 60 * 1000);
    return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
  }
  const str = String(firstCell ?? "");
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (m) {
    const dt = new Date(Date.parse(str));
    if (!Number.isNaN(dt.getTime())) {
      const shifted = new Date(dt.getTime() + 6 * 60 * 60 * 1000);
      return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
    }
  }
  return { year: 2026, month: 12 };
}

export function isCalendarMatrixSheet(buffer: Buffer, requestedSheet?: string): boolean {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheetName =
    requestedSheet && wb.SheetNames.includes(requestedSheet)
      ? requestedSheet
      : wb.SheetNames[0];
  if (!sheetName) return false;
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], {
    header: 1,
    defval: "",
  });
  if (rows.length < 3) return false;
  const row0 = rows[0] ?? [];
  const row1 = rows[1] ?? [];
  const hasDayNumbers = row0.slice(8, 20).some((v) => Number(v) === 1 || Number(v) === 2);
  const hasSiteHeader = row1
    .slice(0, 8)
    .some((v) => /site\s*name/i.test(String(v ?? "")));
  return hasDayNumbers && hasSiteHeader;
}

export const calendarMatrixImportService = {
  inspectAndPreview(
    buffer: Buffer,
    fileName: string,
    fileSize: number,
    requestedSheet?: string,
    serviceType = "General Pest Control"
  ): MatrixImportPreview {
    const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
    if (wb.SheetNames.length === 0) {
      throw new AppError("Uploaded spreadsheet contains no worksheets", 400, "EMPTY_WORKBOOK");
    }
    const sheetName =
      requestedSheet && wb.SheetNames.includes(requestedSheet)
        ? requestedSheet
        : wb.SheetNames[0];

    const grid = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], {
      header: 1,
      defval: "",
    });

    if (grid.length < 3) {
      throw new AppError("Calendar matrix requires at least 2 header rows + data", 400, "INVALID_MATRIX");
    }

    const row0 = grid[0] ?? [];
    const row1 = grid[1] ?? [];
    const { year, month } = detectCalendarYearMonth(row0);

    // Find column indices dynamically from row0 & row1
    let siteCol = row1.findIndex((c) => /site\s*name/i.test(String(c ?? "")));
    if (siteCol < 0) siteCol = 1;
    let areaCol = row1.findIndex((c) => /^area$/i.test(String(c ?? "").trim()));
    if (areaCol < 0) areaCol = 3;
    let techCol = row0.findIndex((c) => /technician/i.test(String(c ?? "")));
    if (techCol < 0) techCol = 39;
    let timeCol = row0.findIndex((c) => /^time$/i.test(String(c ?? "").trim()));
    if (timeCol < 0) timeCol = 40;

    const dayColumns: { colIndex: number; day: number }[] = [];
    for (let c = 0; c < row0.length; c += 1) {
      const num = Number(row0[c]);
      if (Number.isInteger(num) && num >= 1 && num <= 31) {
        dayColumns.push({ colIndex: c, day: num });
      }
    }

    if (dayColumns.length === 0) {
      throw new AppError("Could not detect day columns (1..31) in header row 1", 400, "NO_DAY_COLUMNS");
    }

    const parsedRows: MatrixRowPreview[] = [];
    const uniqueCustomers = new Set<string>();

    for (let r = 2; r < grid.length; r += 1) {
      const row = grid[r] ?? [];
      const rawSiteName = String(row[siteCol] ?? "").trim();
      if (!rawSiteName) continue;

      const srNo = String(row[0] ?? "").trim();
      const rawArea = String(row[areaCol] ?? "").trim();
      const rawTech = String(row[techCol] ?? "").trim();
      const rawTime = String(row[timeCol] ?? "").trim();

      if (SKIP_EXACT_PATTERNS.some((p) => p.test(rawSiteName))) {
        parsedRows.push({
          rowNumber: r + 1,
          srNo,
          rawSiteName,
          customerName: rawSiteName,
          siteName: rawSiteName,
          phone: null,
          area: normalizeArea(rawArea),
          technicianName: normalizeTechnicianName(rawTech),
          preferredTime: rawTime || null,
          constraints: null,
          visitDays: [],
          skipped: true,
          skipReason: "Multi-store summary row skipped per import rules",
        });
        continue;
      }

      const visitDays: number[] = [];
      const dayMarkers: string[] = [];
      for (const dc of dayColumns) {
        const val = String(row[dc.colIndex] ?? "").trim();
        if (val !== "") {
          visitDays.push(dc.day);
          dayMarkers.push(val);
        }
      }

      const { cleanedName, phone, constraints } = extractPhonesAndConstraints(
        rawSiteName,
        rawTime,
        dayMarkers
      );
      const { customerName, siteName } = resolveCustomerAndSite(rawSiteName, cleanedName);
      uniqueCustomers.add(customerName.toLowerCase());

      parsedRows.push({
        rowNumber: r + 1,
        srNo,
        rawSiteName,
        customerName,
        siteName,
        phone,
        area: normalizeArea(rawArea),
        technicianName: normalizeTechnicianName(rawTech),
        preferredTime: rawTime || null,
        constraints,
        visitDays,
        skipped: false,
        skipReason: null,
      });
    }

    const activeRows = parsedRows.filter((r) => !r.skipped);
    const skippedRows = parsedRows.filter((r) => r.skipped).length;
    const clientsSitesOnlyRows = activeRows.filter((r) => r.visitDays.length === 0).length;
    const rowsWithVisits = activeRows.filter((r) => r.visitDays.length > 0).length;
    const totalVisitsToCreate = activeRows.reduce((s, r) => s + r.visitDays.length, 0);

    return {
      fileName,
      fileSize,
      sheetName,
      year,
      month,
      serviceType,
      summary: {
        totalDataRows: parsedRows.length,
        skippedRows,
        clientsSitesOnlyRows,
        rowsWithVisits,
        uniqueCustomersEstimate: uniqueCustomers.size,
        totalVisitsToCreate,
      },
      rows: parsedRows,
    };
  },

  async commitCalendarMatrix(params: {
    buffer: Buffer;
    fileName: string;
    fileSize: number;
    sheetName?: string;
    serviceType?: string;
    uploadedById?: string;
  }): Promise<MatrixImportResult> {
    const preview = this.inspectAndPreview(
      params.buffer,
      params.fileName,
      params.fileSize,
      params.sheetName,
      params.serviceType ?? "General Pest Control"
    );

    const batch = await prisma.importBatch.create({
      data: {
        fileName: preview.fileName,
        fileSize: preview.fileSize,
        sheetName: preview.sheetName,
        uploadedById: params.uploadedById ?? null,
        status: "PREVIEWED",
        detectedColumns: ["Sr No", "Site Name", "AREA", "Day 1..31", "Technician Name", "Time"],
        columnMapping: {
          mode: "CALENDAR_MATRIX",
          year: preview.year,
          month: preview.month,
          serviceType: preview.serviceType,
        },
        totalRows: preview.summary.totalDataRows,
      },
    });

    const customerMap = new Map<string, { id: string; reminderEnabled: boolean; phone: string | null }>();
    const existingCustomers = await prisma.customer.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, reminderEnabled: true, phone: true },
    });
    for (const c of existingCustomers) {
      customerMap.set(c.name.toLowerCase().trim(), c);
    }

    const techMap = new Map<string, string>();
    const existingTechs = await prisma.technician.findMany({
      select: { id: true, name: true },
    });
    for (const t of existingTechs) {
      techMap.set(t.name.toLowerCase().trim(), t.id);
    }

    const siteMap = new Map<string, string>();
    const existingSites = await prisma.customerSite.findMany({
      select: { id: true, customerId: true, siteName: true },
    });
    for (const s of existingSites) {
      siteMap.set(`${s.customerId}|${s.siteName.toLowerCase().trim()}`, s.id);
    }

    let customersCreated = 0;
    let sitesCreated = 0;
    let techniciansCreated = 0;
    let visitsCreated = 0;
    let duplicatesSkipped = 0;
    let rowsSkipped = 0;

    // Preload existing dedupeKeys to prevent duplicate visits on re-import
    const existingVisits = await prisma.serviceVisit.findMany({
      where: { dedupeKey: { not: null } },
      select: { dedupeKey: true },
    });
    const existingDedupeKeys = new Set(existingVisits.map((v) => v.dedupeKey!));

    const daysInMonth = new Date(Date.UTC(preview.year, preview.month, 0)).getUTCDate();

    const importRowDocs: {
      batchId: string;
      rowNumber: number;
      rawData: object;
      normalizedData?: object;
      status: "INVALID" | "IMPORTED";
      errorReason?: string | null;
      rowHash: string;
      createdCustomerId?: string;
      createdSiteId?: string;
    }[] = [];

    const visitDocs: {
      customerId: string;
      siteId: string;
      serviceType: string;
      originalScheduledDate: Date;
      scheduledDate: Date;
      status: "ASSIGNED" | "SCHEDULED";
      priority: "NORMAL";
      adminNotes: string | null;
      reminderScheduled: boolean;
      source: "EXCEL_IMPORT";
      importBatchId: string;
      dedupeKey: string;
    }[] = [];

    const techByDedupeKey = new Map<string, string>();

    for (const row of preview.rows) {
      const rowHash = crypto
        .createHash("sha256")
        .update(`matrix:${preview.year}-${preview.month}:${row.rowNumber}:${row.rawSiteName}`)
        .digest("hex");

      if (row.skipped) {
        rowsSkipped += 1;
        importRowDocs.push({
          batchId: batch.id,
          rowNumber: row.rowNumber,
          rawData: {
            srNo: row.srNo,
            siteName: row.rawSiteName,
            area: row.area,
          },
          status: "INVALID",
          errorReason: row.skipReason,
          rowHash,
        });
        continue;
      }

      // 1. Customer (group multi-branch under 1 customer)
      const cKey = row.customerName.toLowerCase().trim();
      let customer = customerMap.get(cKey);
      if (!customer) {
        const created = await prisma.customer.create({
          data: {
            type: "B2B",
            name: row.customerName,
            companyName: row.customerName,
            phone: row.phone,
            reminderEnabled: defaultReminderForCustomerType("B2B"),
            isActive: true,
          },
          select: { id: true, name: true, reminderEnabled: true, phone: true },
        });
        customer = created;
        customerMap.set(cKey, created);
        customersCreated += 1;
      } else if (!customer.phone && row.phone) {
        await prisma.customer.update({
          where: { id: customer.id },
          data: { phone: row.phone },
        });
        customer.phone = row.phone;
      }

      // 2. Site under customer (in-memory lookup avoids MongoDB $regexMatch on parentheses)
      const siteKey = `${customer.id}|${row.siteName.toLowerCase().trim()}`;
      let siteId = siteMap.get(siteKey);

      if (!siteId) {
        const address = row.area ? `${row.siteName}, ${row.area}` : row.siteName;
        const createdSite = await prisma.customerSite.create({
          data: {
            customerId: customer.id,
            siteName: row.siteName,
            address,
            area: row.area,
            propertyType: "COMMERCIAL",
            accessNotes: row.constraints,
            isActive: true,
          },
          select: { id: true },
        });
        siteId = createdSite.id;
        siteMap.set(siteKey, siteId);
        sitesCreated += 1;
      }

      // 3. Technician (if provided)
      let technicianId: string | null = null;
      if (row.technicianName) {
        const tKey = row.technicianName.toLowerCase().trim();
        technicianId = techMap.get(tKey) ?? null;
        if (!technicianId) {
          const createdTech = await prisma.technician.create({
            data: {
              name: row.technicianName,
              phone: null,
              availabilityStatus: "AVAILABLE",
              isActive: true,
            },
            select: { id: true },
          });
          technicianId = createdTech.id;
          techMap.set(tKey, technicianId);
          techniciansCreated += 1;
        }
      }

      importRowDocs.push({
        batchId: batch.id,
        rowNumber: row.rowNumber,
        rawData: {
          srNo: row.srNo,
          rawSiteName: row.rawSiteName,
          area: row.area,
          technicianName: row.technicianName,
          preferredTime: row.preferredTime,
          visitDays: row.visitDays,
        },
        normalizedData: {
          customerName: row.customerName,
          siteName: row.siteName,
          phone: row.phone,
          area: row.area,
          constraints: row.constraints,
        },
        status: "IMPORTED",
        rowHash,
        createdCustomerId: customer.id,
        createdSiteId: siteId,
      });

      // 4. Visits (only for rows with marked dates in 1..31)
      for (const day of row.visitDays) {
        if (day < 1 || day > daysInMonth) continue;
        const dateIso = `${preview.year}-${String(preview.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const dedupeKey = `matrix:${dateIso}:${customer.id}:${siteId}`;

        if (existingDedupeKeys.has(dedupeKey)) {
          duplicatesSkipped += 1;
          continue;
        }
        existingDedupeKeys.add(dedupeKey);

        const scheduledDate = new Date(`${dateIso}T00:00:00.000Z`);
        visitDocs.push({
          customerId: customer.id,
          siteId,
          serviceType: preview.serviceType,
          originalScheduledDate: scheduledDate,
          scheduledDate,
          status: technicianId ? "ASSIGNED" : "SCHEDULED",
          priority: "NORMAL",
          adminNotes: row.constraints,
          reminderScheduled: customer.reminderEnabled,
          source: "EXCEL_IMPORT",
          importBatchId: batch.id,
          dedupeKey,
        });

        if (technicianId) {
          techByDedupeKey.set(dedupeKey, technicianId);
        }
        visitsCreated += 1;
      }
    }

    if (importRowDocs.length > 0) {
      await prisma.importRow.createMany({ data: importRowDocs });
    }

    if (visitDocs.length > 0) {
      await prisma.serviceVisit.createMany({ data: visitDocs });

      if (techByDedupeKey.size > 0) {
        const createdVisits = await prisma.serviceVisit.findMany({
          where: { importBatchId: batch.id },
          select: { id: true, dedupeKey: true },
        });
        const assignmentDocs = createdVisits
          .filter((v) => v.dedupeKey && techByDedupeKey.has(v.dedupeKey))
          .map((v) => ({
            visitId: v.id,
            technicianId: techByDedupeKey.get(v.dedupeKey!)!,
            assignedById: params.uploadedById ?? null,
            isCurrent: true,
          }));

        if (assignmentDocs.length > 0) {
          await prisma.technicianAssignment.createMany({ data: assignmentDocs });
        }
      }
    }

    await prisma.importBatch.update({
      where: { id: batch.id },
      data: {
        status: rowsSkipped > 0 || duplicatesSkipped > 0 ? "PARTIAL" : "COMPLETED",
        importedRows: preview.summary.totalDataRows - rowsSkipped,
        duplicateRows: duplicatesSkipped,
        failedRows: rowsSkipped,
      },
    });

    return {
      batchId: batch.id,
      fileName: preview.fileName,
      year: preview.year,
      month: preview.month,
      customersCreated,
      sitesCreated,
      techniciansCreated,
      visitsCreated,
      duplicatesSkipped,
      rowsSkipped,
    };
  },
};

export function formatMatrixDateLabel(year: number, month: number, day: number): string {
  return formatDateISO(new Date(Date.UTC(year, month - 1, day)));
}

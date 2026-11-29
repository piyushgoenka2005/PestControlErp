import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { AppError, handleApiError, ok } from "@/lib/api-response";
import {
  calendarMatrixImportService,
  isCalendarMatrixSheet,
} from "@/server/services/calendar-matrix-import.service";
import { excelImportService } from "@/server/services/excel-import.service";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
    await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER"]);
    const formData = await req.formData();
    const file = formData.get("file");
    const sheetName = formData.get("sheetName");

    if (!(file instanceof File)) {
      throw new AppError("Please upload an Excel (.xlsx, .xls) or CSV file", 400, "MISSING_FILE");
    }

    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      throw new AppError("File size must be between 1 byte and 10 MB", 400, "INVALID_FILE_SIZE");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const requestedSheet = typeof sheetName === "string" && sheetName ? sheetName : undefined;

    if (isCalendarMatrixSheet(buffer, requestedSheet)) {
      const matrixPreview = calendarMatrixImportService.inspectAndPreview(
        buffer,
        file.name,
        file.size,
        requestedSheet
      );
      return ok({
        isCalendarMatrix: true,
        matrixPreview,
      });
    }

    const info = excelImportService.inspectBuffer(
      buffer,
      file.name,
      file.size,
      requestedSheet
    );

    return ok({
      isCalendarMatrix: false,
      ...info,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

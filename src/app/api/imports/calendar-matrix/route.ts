import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { AppError, handleApiError, ok } from "@/lib/api-response";
import { calendarMatrixImportService } from "@/server/services/calendar-matrix-import.service";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const session = await requireApiSession(req);
    const formData = await req.formData();
    const file = formData.get("file");
    const sheetName = formData.get("sheetName");
    const action = String(formData.get("action") ?? "preview");
    const serviceType = String(formData.get("serviceType") ?? "General Pest Control").trim() || "General Pest Control";

    if (!(file instanceof File)) {
      throw new AppError("Please upload an Excel (.xlsx, .xls) file", 400, "MISSING_FILE");
    }
    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      throw new AppError("File size must be between 1 byte and 10 MB", 400, "INVALID_FILE_SIZE");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const sheet = typeof sheetName === "string" && sheetName ? sheetName : undefined;

    if (action === "commit") {
      const result = await calendarMatrixImportService.commitCalendarMatrix({
        buffer,
        fileName: file.name,
        fileSize: file.size,
        sheetName: sheet,
        serviceType,
        uploadedById: session?.sub,
      });
      return ok(result, 201);
    }

    const preview = calendarMatrixImportService.inspectAndPreview(
      buffer,
      file.name,
      file.size,
      sheet,
      serviceType
    );
    return ok(preview);
  } catch (error) {
    return handleApiError(error);
  }
}

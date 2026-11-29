import type { NextRequest } from "next/server";
import { requireApiSession } from "@/lib/api-auth";
import { AppError, handleApiError, ok } from "@/lib/api-response";
import { excelImportService } from "@/server/services/excel-import.service";
import { columnMappingSchema } from "@/server/validations/import";

export async function POST(req: NextRequest) {
  try {
    const session = await requireApiSession(req, ["ADMIN", "MANAGER", "DISPATCHER"]);
    const formData = await req.formData();
    const file = formData.get("file");
    const sheetName = formData.get("sheetName");
    const mappingRaw = formData.get("mapping");

    if (!(file instanceof File)) {
      throw new AppError("Missing uploaded file", 400, "MISSING_FILE");
    }
    if (typeof mappingRaw !== "string") {
      throw new AppError("Missing column mapping configuration", 400, "MISSING_MAPPING");
    }

    const mapping = columnMappingSchema.parse(JSON.parse(mappingRaw));
    const buffer = Buffer.from(await file.arrayBuffer());

    const result = await excelImportService.commitImport({
      buffer,
      fileName: file.name,
      fileSize: file.size,
      sheetName: typeof sheetName === "string" && sheetName ? sheetName : undefined,
      mapping,
      uploadedById: session?.sub,
    });

    return ok(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

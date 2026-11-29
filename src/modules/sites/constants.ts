import type { PropertyType } from "@prisma/client";

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  RESIDENTIAL: "Residential",
  COMMERCIAL: "Commercial",
  WAREHOUSE: "Warehouse",
  RESTAURANT: "Restaurant / F&B",
  HOSPITALITY: "Hospitality",
  OFFICE: "Office",
  INDUSTRIAL: "Industrial",
  RETAIL: "Retail",
  OTHER: "Other",
};

export const PROPERTY_TYPES = Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[];

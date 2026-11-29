import { z } from "zod";

export const propertyTypeEnum = z.enum([
  "RESIDENTIAL",
  "COMMERCIAL",
  "WAREHOUSE",
  "RESTAURANT",
  "HOSPITALITY",
  "OFFICE",
  "INDUSTRIAL",
  "RETAIL",
  "OTHER",
]);

export const createSiteSchema = z.object({
  customerId: z.string().trim().min(1, "Customer is required"),
  siteName: z.string().trim().min(1, "Site name is required").max(150),
  address: z.string().trim().min(3, "Address is required").max(500),
  area: z.string().trim().max(150).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  postalCode: z.string().trim().max(20).optional().or(z.literal("")),
  propertyType: propertyTypeEnum.default("RESIDENTIAL"),
  accessNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const updateSiteSchema = createSiteSchema.omit({ customerId: true }).partial();

export type CreateSiteInput = z.infer<typeof createSiteSchema>;
export type UpdateSiteInput = z.infer<typeof updateSiteSchema>;

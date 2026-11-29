import { z } from "zod";

const optionalText = z.string().trim().max(500).optional().or(z.literal(""));
const optionalEmail = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .optional()
  .or(z.literal(""));

export const createCustomerSchema = z.object({
  customerCode: z.string().trim().max(50).optional().or(z.literal("")),
  type: z.enum(["B2B", "B2C"]),
  name: z.string().trim().min(2, "Customer name is required").max(150),
  companyName: z.string().trim().max(200).optional().or(z.literal("")),
  phone: z.string().trim().min(6, "Valid contact number is required").max(30),
  alternatePhone: z.string().trim().max(30).optional().or(z.literal("")),
  email: optionalEmail,
  billingAddress: optionalText,
  isGstRegistered: z.boolean().optional(),
  gstin: z.string().trim().max(20).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  reminderEnabled: z.boolean().optional(),
  reminderHoursBefore: z.coerce.number().int().min(1).max(168).default(24),
  isActive: z.boolean().default(true),
  initialSite: z
    .object({
      siteName: z.string().trim().min(1, "Site name is required").max(150),
      address: z.string().trim().min(3, "Site address is required").max(500),
      area: z.string().trim().max(150).optional().or(z.literal("")),
      city: z.string().trim().max(100).optional().or(z.literal("")),
      propertyType: z.enum([
        "RESIDENTIAL",
        "COMMERCIAL",
        "WAREHOUSE",
        "RESTAURANT",
        "HOSPITALITY",
        "OFFICE",
        "INDUSTRIAL",
        "RETAIL",
        "OTHER",
      ]),
      accessNotes: optionalText,
    })
    .optional(),
});

export const updateCustomerSchema = createCustomerSchema
  .omit({ initialSite: true })
  .partial()
  .extend({
    name: z.string().trim().min(2, "Customer name is required").max(150).optional(),
    phone: z.string().trim().min(6, "Valid contact number is required").max(30).optional(),
  });

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;

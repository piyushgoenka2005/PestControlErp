import { z } from "zod";
import { propertyTypeEnum } from "./site";

export const serviceFrequencyEnum = z.enum([
  "ONCE_A_MONTH",
  "TWICE_A_MONTH",
  "EVERY_15_DAYS",
  "EVERY_SECOND_DAY",
  "WEEKLY",
  "QUARTERLY",
  "ONE_TIME",
  "CUSTOM",
]);

export const paymentFrequencyEnum = z.enum([
  "MONTHLY",
  "QUARTERLY",
  "HALF_YEARLY",
  "ANNUAL",
  "ONE_TIME",
  "CUSTOM",
]);

export const paymentMethodEnum = z.enum([
  "CASH",
  "BANK_TRANSFER",
  "CHEQUE",
  "UPI",
  "CARD",
  "OTHER",
]);

export const contractStatusEnum = z.enum([
  "UPCOMING",
  "ACTIVE",
  "EXPIRED",
  "CANCELLED",
  "ON_HOLD",
]);

export const weekdayEnum = z.enum([
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
]);

export const shiftEnum = z.enum(["ANY", "DAY", "NIGHT"]);

export const contractServiceItemSchema = z
  .object({
    serviceType: z.string().trim().min(2, "Service type is required").max(120),
    frequency: serviceFrequencyEnum,
    customIntervalDays: z.coerce.number().int().min(1).max(365).optional().nullable(),
    visitsPerCycle: z.coerce.number().int().min(1).max(30).default(1),
    unitPrice: z.coerce.number().min(0).optional().nullable(),
    notes: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine(
    (item) =>
      item.frequency !== "CUSTOM" ||
      (item.customIntervalDays && item.customIntervalDays >= 1),
    {
      message: "Custom frequency requires custom interval days",
      path: ["customIntervalDays"],
    }
  );

export const contractSiteInputSchema = z.object({
  siteName: z.string().trim().min(1, "Site name is required").max(150),
  address: z.string().trim().min(3, "Site address is required").max(500),
  area: z.string().trim().max(150).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  propertyType: propertyTypeEnum.default("COMMERCIAL"),
  accessNotes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const newContractClientSchema = z.object({
  type: z.enum(["B2B", "B2C"]).default("B2B"),
  name: z.string().trim().min(2, "Client name is required").max(150),
  companyName: z.string().trim().max(200).optional().or(z.literal("")),
  phone: z.string().trim().min(6, "Valid contact number is required").max(30),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  billingAddress: z.string().trim().max(500).optional().or(z.literal("")),
  reminderEnabled: z.boolean().optional(),
});

export const createContractSchema = z
  .object({
    clientMode: z.enum(["NEW", "EXISTING"]).default("NEW"),
    customerId: z.string().trim().optional().or(z.literal("")),
    newCustomer: newContractClientSchema.optional(),
    contractNumber: z.string().trim().min(2, "Contract number is required").max(60),
    gstApplicable: z.boolean().default(false),
    gstin: z.string().trim().max(20).optional().or(z.literal("")),
    siteCount: z.coerce.number().int().min(1, "At least 1 site is required").max(50),
    sites: z.array(contractSiteInputSchema).min(1, "Add at least one site address"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be YYYY-MM-DD"),
    totalAmount: z.coerce.number().min(0, "Contract amount cannot be negative"),
    advanceAmount: z.coerce.number().min(0, "Advance cannot be negative").default(0),
    advancePaymentDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Advance date must be YYYY-MM-DD")
      .optional()
      .or(z.literal("")),
    advancePaymentMethod: paymentMethodEnum.default("BANK_TRANSFER"),
    advanceReference: z.string().trim().max(120).optional().or(z.literal("")),
    paymentFrequency: paymentFrequencyEnum,
    paymentFrequencyDays: z.coerce.number().int().min(1).max(365).optional().nullable(),
    preferredDays: z.array(weekdayEnum).default([]),
    preferredWeeks: z.array(z.coerce.number().int().min(1).max(5)).default([]),
    preferredShift: shiftEnum.default("ANY"),
    preferredTime: z.string().trim().max(40).optional().or(z.literal("")),
    callBeforeVisit: z.boolean().default(false),
    constraintNotes: z.string().trim().max(500).optional().or(z.literal("")),
    status: contractStatusEnum.optional(),
    terms: z.string().trim().max(3000).optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    services: z.array(contractServiceItemSchema).min(1, "Select at least one required service"),
    generateVisitsNow: z.boolean().default(false),
  })
  .refine(
    (data) =>
      data.clientMode === "EXISTING"
        ? Boolean(data.customerId && data.customerId.length > 0)
        : Boolean(data.newCustomer),
    {
      message: "Provide new client details or select an existing client",
      path: ["customerId"],
    }
  )
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  })
  .refine((data) => data.advanceAmount <= data.totalAmount, {
    message: "Advance payment cannot exceed total contract amount",
    path: ["advanceAmount"],
  })
  .refine(
    (data) =>
      !data.gstApplicable ||
      (Boolean(data.gstin) &&
        /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(data.gstin!.trim())),
    {
      message: "Enter a valid 15-character GSTIN (e.g. 19ABCDE1234F1Z5)",
      path: ["gstin"],
    }
  )
  .refine(
    (data) =>
      data.paymentFrequency !== "CUSTOM" ||
      (data.paymentFrequencyDays && data.paymentFrequencyDays >= 1),
    {
      message: "Custom payment frequency requires interval days",
      path: ["paymentFrequencyDays"],
    }
  );

export const updateContractStatusSchema = z.object({
  status: contractStatusEnum,
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export type CreateContractInput = z.infer<typeof createContractSchema>;
export type UpdateContractStatusInput = z.infer<typeof updateContractStatusSchema>;

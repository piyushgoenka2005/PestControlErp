import { z } from "zod";

export const columnMappingSchema = z.object({
  customerName: z.string().trim().min(1, "Customer name column mapping is required"),
  companyName: z.string().trim().optional().or(z.literal("")),
  customerType: z.string().trim().optional().or(z.literal("")),
  phone: z.string().trim().optional().or(z.literal("")),
  siteName: z.string().trim().optional().or(z.literal("")),
  address: z.string().trim().min(1, "Address column mapping is required"),
  area: z.string().trim().optional().or(z.literal("")),
  propertyType: z.string().trim().optional().or(z.literal("")),
  serviceType: z.string().trim().min(1, "Service type column mapping is required"),
  scheduledDate: z.string().trim().min(1, "Scheduled date column mapping is required"),
  technicianName: z.string().trim().optional().or(z.literal("")),
  status: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().optional().or(z.literal("")),
});

export type ColumnMappingInput = z.infer<typeof columnMappingSchema>;

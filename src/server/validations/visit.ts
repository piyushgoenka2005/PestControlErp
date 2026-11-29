import { z } from "zod";

export const visitStatusEnum = z.enum([
  "SCHEDULED",
  "ASSIGNED",
  "IN_PROGRESS",
  "COMPLETED",
  "INCOMPLETE",
  "CANCELLED",
]);

export const visitPriorityEnum = z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]);

export const createVisitSchema = z.object({
  customerId: z.string().trim().min(1, "Customer is required"),
  siteId: z.string().trim().min(1, "Site is required"),
  contractId: z.string().trim().optional().or(z.literal("")),
  serviceType: z.string().trim().min(2, "Service type is required").max(120),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Scheduled date must be YYYY-MM-DD"),
  priority: visitPriorityEnum.default("NORMAL"),
  technicianId: z.string().trim().optional().or(z.literal("")),
  adminNotes: z.string().trim().max(1500).optional().or(z.literal("")),
});

export const updateVisitSchema = z.object({
  status: visitStatusEnum.optional(),
  priority: visitPriorityEnum.optional(),
  completionNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  cancellationReason: z.string().trim().max(1000).optional().or(z.literal("")),
  adminNotes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const assignTechnicianSchema = z.object({
  technicianId: z.string().trim().min(1, "Technician is required"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const carryForwardVisitSchema = z.object({
  newScheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "New scheduled date must be YYYY-MM-DD"),
  technicianId: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export type CreateVisitInput = z.infer<typeof createVisitSchema>;
export type UpdateVisitInput = z.infer<typeof updateVisitSchema>;
export type AssignTechnicianInput = z.infer<typeof assignTechnicianSchema>;
export type CarryForwardVisitInput = z.infer<typeof carryForwardVisitSchema>;

import { z } from "zod";

export const technicianAvailabilityEnum = z.enum([
  "AVAILABLE",
  "ON_LEAVE",
  "BUSY",
  "INACTIVE",
]);

export const createTechnicianSchema = z.object({
  employeeCode: z.string().trim().max(40).optional().or(z.literal("")),
  name: z.string().trim().min(2, "Technician name is required").max(120),
  phone: z.string().trim().min(6, "Valid phone number is required").max(30),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .or(z.literal("")),
  specialization: z.string().trim().max(150).optional().or(z.literal("")),
  baseArea: z.string().trim().max(120).optional().or(z.literal("")),
  availabilityStatus: technicianAvailabilityEnum.default("AVAILABLE"),
  isActive: z.boolean().default(true),
});

export const updateTechnicianSchema = createTechnicianSchema.partial();

export type CreateTechnicianInput = z.infer<typeof createTechnicianSchema>;
export type UpdateTechnicianInput = z.infer<typeof updateTechnicianSchema>;

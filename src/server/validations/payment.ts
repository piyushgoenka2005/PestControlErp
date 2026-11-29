import { z } from "zod";
import { paymentMethodEnum } from "./contract";

export const recordPaymentSchema = z.object({
  contractId: z.string().trim().min(1, "Contract is required"),
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  paymentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Payment date must be YYYY-MM-DD"),
  paymentMethod: paymentMethodEnum.default("BANK_TRANSFER"),
  referenceNumber: z.string().trim().max(120).optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

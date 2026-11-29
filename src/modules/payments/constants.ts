import type { PaymentFrequency, PaymentMethod, PaymentScheduleStatus } from "@prisma/client";

export const PAYMENT_FREQUENCY_LABELS: Record<PaymentFrequency, string> = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "Half-Yearly",
  ANNUAL: "Annual",
  ONE_TIME: "One-Time",
  CUSTOM: "Custom Schedule",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "Bank Transfer / NEFT / RTGS",
  UPI: "UPI",
  CASH: "Cash",
  CHEQUE: "Cheque",
  CARD: "Card",
  OTHER: "Other",
};

export const PAYMENT_SCHEDULE_STATUS_LABELS: Record<PaymentScheduleStatus, string> = {
  PENDING: "Pending",
  PARTIAL: "Partial",
  PAID: "Paid",
  OVERDUE: "Overdue",
  WAIVED: "Waived",
};

export const PAYMENT_FREQUENCIES = Object.keys(PAYMENT_FREQUENCY_LABELS) as PaymentFrequency[];
export const PAYMENT_METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

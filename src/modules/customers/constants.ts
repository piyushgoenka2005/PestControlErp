import type { CustomerType } from "@prisma/client";

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  B2B: "Commercial (B2B)",
  B2C: "Residential (B2C)",
};

export function defaultReminderForCustomerType(type: CustomerType): boolean {
  return type === "B2C";
}

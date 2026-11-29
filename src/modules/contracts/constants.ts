import type { ContractStatus, ServiceFrequency } from "@prisma/client";

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  UPCOMING: "Upcoming",
  ACTIVE: "Active",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
  ON_HOLD: "On Hold",
};

export const SERVICE_FREQUENCY_LABELS: Record<ServiceFrequency, string> = {
  ONCE_A_MONTH: "Once a month",
  TWICE_A_MONTH: "Twice a month",
  EVERY_15_DAYS: "Every 15 days",
  EVERY_SECOND_DAY: "Every second day",
  WEEKLY: "Weekly",
  QUARTERLY: "Quarterly",
  ONE_TIME: "One-time",
  CUSTOM: "Custom interval",
};

export const SERVICE_FREQUENCIES = Object.keys(SERVICE_FREQUENCY_LABELS) as ServiceFrequency[];
export const CONTRACT_STATUSES = Object.keys(CONTRACT_STATUS_LABELS) as ContractStatus[];

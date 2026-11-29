import type { VisitPriority, VisitSource, VisitStatus } from "@prisma/client";

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  SCHEDULED: "Scheduled",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  INCOMPLETE: "Incomplete",
  CANCELLED: "Cancelled",
};

export const VISIT_STATUS_COLORS: Record<VisitStatus, string> = {
  SCHEDULED: "bg-slate-100 text-slate-700 border-slate-200",
  ASSIGNED: "bg-blue-50 text-blue-700 border-blue-200",
  IN_PROGRESS: "bg-amber-50 text-amber-700 border-amber-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  INCOMPLETE: "bg-orange-50 text-orange-700 border-orange-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
};

export const VISIT_PRIORITY_LABELS: Record<VisitPriority, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};

export const VISIT_SOURCE_LABELS: Record<VisitSource, string> = {
  MANUAL: "Manual",
  CONTRACT_SCHEDULE: "Contract",
  EXCEL_IMPORT: "Excel Import",
};

export const PENDING_VISIT_STATUSES: VisitStatus[] = [
  "SCHEDULED",
  "ASSIGNED",
  "IN_PROGRESS",
  "INCOMPLETE",
];

export const COMMON_PEST_SERVICE_TYPES = [
  "General Pest Control",
  "Cockroach Control",
  "Termite Treatment",
  "Rodent Control",
  "Bed Bug Treatment",
  "Mosquito Control",
  "Ant Control",
  "Wood Borer Treatment",
  "Fumigation",
  "Bird Control",
  "Disinfection & Sanitization",
] as const;

export const VISIT_STATUSES = Object.keys(VISIT_STATUS_LABELS) as VisitStatus[];
export const VISIT_PRIORITIES = Object.keys(VISIT_PRIORITY_LABELS) as VisitPriority[];

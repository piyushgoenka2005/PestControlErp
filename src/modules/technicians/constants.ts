import type { TechnicianAvailability } from "@prisma/client";

export const TECHNICIAN_AVAILABILITY_LABELS: Record<TechnicianAvailability, string> = {
  AVAILABLE: "Available",
  BUSY: "Busy / In Field",
  ON_LEAVE: "On Leave",
  INACTIVE: "Inactive",
};

export const TECHNICIAN_AVAILABILITY_COLORS: Record<TechnicianAvailability, string> = {
  AVAILABLE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  BUSY: "bg-amber-50 text-amber-700 border-amber-200",
  ON_LEAVE: "bg-slate-100 text-slate-600 border-slate-200",
  INACTIVE: "bg-rose-50 text-rose-700 border-rose-200",
};

export const TECHNICIAN_AVAILABILITIES = Object.keys(
  TECHNICIAN_AVAILABILITY_LABELS
) as TechnicianAvailability[];

import { cn } from "cn";
import {
  VISIT_STATUS_COLORS,
  VISIT_STATUS_LABELS,
} from "@/modules/services/constants";
import type { VisitStatus } from "@prisma/client";

export function VisitStatusBadge({ status }: { status: VisitStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        VISIT_STATUS_COLORS[status]
      )}
    >
      {VISIT_STATUS_LABELS[status]}
    </span>
  );
}

"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, CalendarClock, UserCheck } from "lucide-react";
import { cn } from "cn";
import {
  formatDisplayDate,
  formatMonthYearLabel,
  getMonthGridRange,
  getTodayDateISO,
  shiftYearMonth,
} from "@/lib/date";
import {
  VISIT_STATUSES,
  VISIT_STATUS_LABELS,
} from "@/modules/services/constants";
import type { VisitStatus } from "@prisma/client";
import type { ScheduleVisitItem } from "./schedule-client";

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const MINI_WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"] as const;

const EVENT_PILL_STYLES: Record<VisitStatus, string> = {
  SCHEDULED: "bg-emerald-600/90 text-white hover:bg-emerald-700",
  ASSIGNED: "bg-blue-600/90 text-white hover:bg-blue-700",
  IN_PROGRESS: "bg-amber-500 text-white hover:bg-amber-600",
  COMPLETED: "bg-teal-700 text-white hover:bg-teal-800",
  INCOMPLETE: "bg-orange-600 text-white hover:bg-orange-700",
  CANCELLED: "bg-rose-500/85 text-white line-through hover:bg-rose-600",
};

const STATUS_DOT_STYLES: Record<VisitStatus, string> = {
  SCHEDULED: "bg-emerald-600",
  ASSIGNED: "bg-blue-600",
  IN_PROGRESS: "bg-amber-500",
  COMPLETED: "bg-teal-700",
  INCOMPLETE: "bg-orange-600",
  CANCELLED: "bg-rose-500",
};

interface ScheduleCalendarProps {
  activeMonth: string;
  visits: ScheduleVisitItem[];
  visibleStatuses: Record<VisitStatus, boolean>;
  onToggleStatus: (status: VisitStatus) => void;
  onSelectMonth: (yearMonth: string) => void;
  onSelectDay: (dateISO: string) => void;
}

export function ScheduleCalendar({
  activeMonth,
  visits,
  visibleStatuses,
  onToggleStatus,
  onSelectMonth,
  onSelectDay,
}: ScheduleCalendarProps) {
  const todayISO = React.useMemo(() => getTodayDateISO(), []);
  const [miniMonthState, setMiniMonthState] = React.useState<{
    base: string;
    value: string;
  } | null>(null);
  const [hoveredDay, setHoveredDay] = React.useState<string | null>(null);

  const miniMonth =
    miniMonthState?.base === activeMonth ? miniMonthState.value : activeMonth;

  const mainGrid = React.useMemo(() => getMonthGridRange(activeMonth), [activeMonth]);
  const miniGrid = React.useMemo(() => getMonthGridRange(miniMonth), [miniMonth]);

  const visitsByDate = React.useMemo(() => {
    const map = new Map<string, ScheduleVisitItem[]>();
    for (const v of visits) {
      if (!visibleStatuses[v.status]) continue;
      const list = map.get(v.scheduledDate);
      if (list) {
        list.push(v);
      } else {
        map.set(v.scheduledDate, [v]);
      }
    }
    return map;
  }, [visits, visibleStatuses]);

  const monthStatusCounts = React.useMemo(() => {
    const counts: Record<VisitStatus, number> = {
      SCHEDULED: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      INCOMPLETE: 0,
      CANCELLED: 0,
    };
    for (const v of visits) {
      if (v.scheduledDate.startsWith(activeMonth)) {
        counts[v.status] += 1;
      }
    }
    return counts;
  }, [visits, activeMonth]);

  const totalMonthVisits = React.useMemo(
    () => Object.values(monthStatusCounts).reduce((a, b) => a + b, 0),
    [monthStatusCounts]
  );

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      {/* Left Google Calendar-style Sidebar */}
      <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-20 lg:w-60">
        {/* Mini Month Picker */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">
              {formatMonthYearLabel(miniMonth)}
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Previous mini month"
                onClick={() =>
                  setMiniMonthState({
                    base: activeMonth,
                    value: shiftYearMonth(miniMonth, -1),
                  })
                }
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Next mini month"
                onClick={() =>
                  setMiniMonthState({
                    base: activeMonth,
                    value: shiftYearMonth(miniMonth, 1),
                  })
                }
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-y-1 text-center text-[11px]">
            {MINI_WEEKDAYS.map((d, idx) => (
              <div key={idx} className="py-1 font-medium text-slate-400">
                {d}
              </div>
            ))}
            {miniGrid.days.map((dayISO) => {
              const inMiniMonth = dayISO.startsWith(miniMonth);
              const isToday = dayISO === todayISO;
              const dayNum = Number(dayISO.slice(8, 10));
              const hasVisits = (visitsByDate.get(dayISO)?.length ?? 0) > 0;
              return (
                <button
                  key={dayISO}
                  type="button"
                  onClick={() => {
                    const ym = dayISO.slice(0, 7);
                    if (ym !== activeMonth) onSelectMonth(ym);
                    onSelectDay(dayISO);
                  }}
                  className={cn(
                    "relative mx-auto flex size-7 items-center justify-center rounded-full text-xs transition",
                    isToday
                      ? "bg-blue-600 font-semibold text-white hover:bg-blue-700"
                      : inMiniMonth
                        ? "text-slate-700 hover:bg-slate-100"
                        : "text-slate-300 hover:bg-slate-50"
                  )}
                >
                  {dayNum}
                  {hasVisits && !isToday && (
                    <span className="absolute bottom-0.5 size-1 rounded-full bg-emerald-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Status Calendars (filterable like Google Calendar) */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Visit Calendars
            </h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
              {totalMonthVisits} in month
            </span>
          </div>
          <div className="space-y-1.5">
            {VISIT_STATUSES.map((status) => {
              const checked = visibleStatuses[status];
              return (
                <label
                  key={status}
                  className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-xs transition hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleStatus(status)}
                      className="size-3.5 rounded border-slate-300 accent-emerald-700"
                    />
                    <span
                      className={cn("size-2.5 rounded-xs", STATUS_DOT_STYLES[status])}
                    />
                    <span className="text-slate-700">
                      {VISIT_STATUS_LABELS[status]}
                    </span>
                  </span>
                  <span className="tabular-nums text-[11px] font-medium text-slate-400">
                    {monthStatusCounts[status]}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main 7-Column Month Grid */}
      <div className="min-w-0 flex-1 overflow-visible rounded-xl border border-slate-200 bg-white shadow-xs">
        {/* Weekday Header */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="border-r border-slate-200 py-2 text-center text-[11px] font-semibold tracking-wider text-slate-500 last:border-r-0"
            >
              {wd}
            </div>
          ))}
        </div>

        {/* 6x7 Day Cells */}
        <div className="grid grid-cols-7">
          {mainGrid.days.map((dayISO, index) => {
            const rowIdx = Math.floor(index / 7);
            const colIdx = index % 7;
            const inActiveMonth = dayISO.startsWith(activeMonth);
            const isToday = dayISO === todayISO;
            const dayNum = Number(dayISO.slice(8, 10));
            const dayVisits = visitsByDate.get(dayISO) ?? [];
            const visibleEvents = dayVisits.slice(0, 3);
            const hiddenCount = dayVisits.length - visibleEvents.length;
            const isHovered = hoveredDay === dayISO;

            // Format 1st of month cleanly like Google Calendar ("1 Dec")
            const dateChipText =
              dayNum === 1
                ? new Intl.DateTimeFormat("en-US", {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  }).format(new Date(`${dayISO}T00:00:00Z`))
                : String(dayNum);

            const statusCountsForDay = VISIT_STATUSES.map((s) => ({
              status: s,
              count: dayVisits.filter((v) => v.status === s).length,
            })).filter((x) => x.count > 0);

            return (
              <div
                key={dayISO}
                role="button"
                tabIndex={0}
                onMouseEnter={() => setHoveredDay(dayISO)}
                onMouseLeave={() =>
                  setHoveredDay((curr) => (curr === dayISO ? null : curr))
                }
                onClick={() => onSelectDay(dayISO)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectDay(dayISO);
                  }
                }}
                className={cn(
                  "group relative flex min-h-[118px] cursor-pointer flex-col border-r border-b border-slate-200 p-1.5 text-left transition-colors sm:min-h-[132px]",
                  colIdx === 6 && "border-r-0",
                  rowIdx === 5 && "border-b-0",
                  inActiveMonth
                    ? "bg-white hover:bg-slate-50/80"
                    : "bg-slate-50/60 hover:bg-slate-100/70"
                )}
              >
                {/* Day Number Header */}
                <div className="mb-1 flex items-center justify-between px-0.5">
                  <span
                    className={cn(
                      "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-medium",
                      isToday
                        ? "bg-blue-600 font-semibold text-white"
                        : inActiveMonth
                          ? "text-slate-700 group-hover:bg-slate-200/70"
                          : "text-slate-400"
                    )}
                  >
                    {dateChipText}
                  </span>

                  {dayVisits.length > 0 && (
                    <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
                      {dayVisits.length} {dayVisits.length === 1 ? "visit" : "visits"}
                    </span>
                  )}
                </div>

                {/* Event Bars */}
                <div className="flex flex-1 flex-col gap-1">
                  {visibleEvents.map((visit) => (
                    <div
                      key={visit.id}
                      className={cn(
                        "truncate rounded px-1.5 py-0.5 text-[11px] leading-tight font-medium shadow-2xs transition",
                        EVENT_PILL_STYLES[visit.status]
                      )}
                    >
                      {visit.customerName}
                      {visit.siteName && visit.siteName !== visit.customerName
                        ? ` · ${visit.siteName}`
                        : ""}
                    </div>
                  ))}
                  {hiddenCount > 0 && (
                    <div className="px-1 pt-0.5 text-[11px] font-semibold text-slate-600 group-hover:text-slate-900">
                      +{hiddenCount} more
                    </div>
                  )}
                </div>

                {/* Hover Dialog Box Summary */}
                {isHovered && (
                  <div
                    className={cn(
                      "pointer-events-none absolute z-40 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl ring-1 ring-slate-900/5",
                      colIdx >= 4 ? "right-1" : "left-1",
                      rowIdx >= 4 ? "bottom-full mb-1.5" : "top-9"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          {formatDisplayDate(dayISO)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Daily Schedule Overview
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
                          dayVisits.length > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        )}
                      >
                        {dayVisits.length}{" "}
                        {dayVisits.length === 1 ? "visit" : "visits"}
                      </span>
                    </div>

                    {dayVisits.length === 0 ? (
                      <div className="flex items-center gap-2 py-3 text-xs text-slate-500">
                        <CalendarClock className="size-4 text-slate-300" />
                        <span>No visits scheduled. Click to add one.</span>
                      </div>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {/* Breakdown Chips */}
                        <div className="flex flex-wrap gap-1">
                          {statusCountsForDay.map(({ status, count }) => (
                            <span
                              key={status}
                              className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  STATUS_DOT_STYLES[status]
                                )}
                              />
                              {count} {VISIT_STATUS_LABELS[status]}
                            </span>
                          ))}
                        </div>

                        {/* Top Scheduled Visits Preview */}
                        <div className="space-y-1.5 border-t border-slate-100 pt-2">
                          {dayVisits.slice(0, 5).map((v) => (
                            <div
                              key={v.id}
                              className="flex items-start justify-between gap-2 text-[11px]"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium text-slate-800">
                                  {v.customerName}
                                </p>
                                <p className="truncate text-[10px] text-slate-500">
                                  {v.siteName}
                                  {v.area ? ` · ${v.area}` : ""} · {v.serviceType}
                                </p>
                              </div>
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600 ring-1 ring-slate-200/70">
                                <UserCheck className="size-2.5 text-slate-400" />
                                {v.technicianName || "Unassigned"}
                              </span>
                            </div>
                          ))}
                          {dayVisits.length > 5 && (
                            <p className="pt-0.5 text-[10px] font-medium text-emerald-700">
                              +{dayVisits.length - 5} more visits · Click day to
                              view & manage all
                            </p>
                          )}
                          {dayVisits.length <= 5 && (
                            <p className="pt-0.5 text-[10px] text-slate-400">
                              Click day to assign technicians or update status
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

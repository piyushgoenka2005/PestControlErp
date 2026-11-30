/**
 * Date utilities for PostgreSQL `@db.Date` columns.
 * Always normalizes calendar dates to UTC midnight (`YYYY-MM-DDT00:00:00.000Z`)
 * so date-based filtering never shifts across server/client timezones.
 */

export function formatDateISO(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayDateISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTomorrowDateISO(baseIso?: string): string {
  const base = parseDateOnly(baseIso ?? getTodayDateISO());
  base.setUTCDate(base.getUTCDate() + 1);
  return formatDateISO(base);
}

export function addDaysUTC(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function addMonthsUTC(date: Date, months: number): Date {
  const next = new Date(date.getTime());
  const day = next.getUTCDate();
  next.setUTCMonth(next.getUTCMonth() + months);
  if (next.getUTCDate() < day) {
    next.setUTCDate(0);
  }
  return next;
}

export function parseDateOnly(input: string | Date): Date {
  if (input instanceof Date) {
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }
  const trimmed = input.trim();
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) {
      return d;
    }
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: "${input}"`);
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

export function formatDisplayDate(input: string | Date): string {
  const d = typeof input === "string" ? parseDateOnly(input) : input;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Returns the 6-week (42-day, Sun-Sat) UTC calendar grid bounds and ISO date list for a `YYYY-MM` month.
 */
export function getMonthGridRange(yearMonth: string): {
  yearMonth: string;
  monthStartISO: string;
  monthEndISO: string;
  gridStartISO: string;
  gridEndISO: string;
  days: string[];
} {
  const [yStr, mStr] = yearMonth.split("-");
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const monthStart = new Date(Date.UTC(year, monthIndex, 1));
  const monthEnd = new Date(Date.UTC(year, monthIndex + 1, 0));

  const startOffset = monthStart.getUTCDay(); // 0 = Sunday
  const gridStart = addDaysUTC(monthStart, -startOffset);
  const days: string[] = [];
  for (let i = 0; i < 42; i++) {
    days.push(formatDateISO(addDaysUTC(gridStart, i)));
  }

  return {
    yearMonth,
    monthStartISO: formatDateISO(monthStart),
    monthEndISO: formatDateISO(monthEnd),
    gridStartISO: days[0],
    gridEndISO: days[41],
    days,
  };
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [yStr, mStr] = yearMonth.split("-");
  const shifted = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + deltaMonths, 1));
  return formatDateISO(shifted).slice(0, 7);
}

export function formatMonthYearLabel(yearMonth: string): string {
  const [yStr, mStr] = yearMonth.split("-");
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

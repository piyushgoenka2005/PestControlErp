import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { addDaysUTC, addMonthsUTC, formatDateISO, parseDateOnly } from "@/lib/date";
import { defaultReminderForCustomerType } from "@/modules/customers/constants";
import { contractRepo, type ContractListFilter } from "@/server/repositories/contract.repo";
import type {
  ContractStatus,
  PaymentFrequency,
  Prisma,
  ServiceFrequency,
} from "@prisma/client";
import type {
  CreateContractInput,
  UpdateContractStatusInput,
} from "@/server/validations/contract";

const WEEKDAY_INDEX: Record<string, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

export interface VisitConstraintOptions {
  preferredDays?: string[];
  preferredWeeks?: number[];
  preferredShift?: string | null;
  preferredTime?: string | null;
  callBeforeVisit?: boolean;
  constraintNotes?: string | null;
}

function snapToNearestAllowedDay(
  target: Date,
  allowedDayIndexes: Set<number>,
  startDate: Date,
  endDate: Date
): Date {
  if (allowedDayIndexes.size === 0 || allowedDayIndexes.has(target.getUTCDay())) {
    return target;
  }

  for (let offset = 1; offset <= 6; offset += 1) {
    const forward = addDaysUTC(target, offset);
    if (
      forward.getTime() <= endDate.getTime() &&
      allowedDayIndexes.has(forward.getUTCDay())
    ) {
      return forward;
    }
    const backward = addDaysUTC(target, -offset);
    if (
      backward.getTime() >= startDate.getTime() &&
      allowedDayIndexes.has(backward.getUTCDay())
    ) {
      return backward;
    }
  }
  return target;
}

function getNthWeekdaysInMonth(
  year: number,
  monthZeroBased: number,
  allowedDayIndexes: Set<number>,
  weeks: number[]
): Date[] {
  const results: Date[] = [];
  const daysInMonth = new Date(Date.UTC(year, monthZeroBased + 1, 0)).getUTCDate();
  const occurrenceCounters = new Map<number, number>();

  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = new Date(Date.UTC(year, monthZeroBased, day));
    const dow = d.getUTCDay();
    if (!allowedDayIndexes.has(dow)) continue;
    const count = (occurrenceCounters.get(dow) ?? 0) + 1;
    occurrenceCounters.set(dow, count);
    if (weeks.includes(count)) {
      results.push(d);
    }
  }
  return results;
}

function computeVisitDates(
  startDate: Date,
  endDate: Date,
  frequency: ServiceFrequency,
  customIntervalDays?: number | null,
  constraints: VisitConstraintOptions = {}
): Date[] {
  const allowedDayIndexes = new Set(
    (constraints.preferredDays ?? [])
      .map((d) => WEEKDAY_INDEX[d.toUpperCase()])
      .filter((n): n is number => typeof n === "number")
  );
  const preferredWeeks = constraints.preferredWeeks ?? [];

  // 1) Specific week(s) of month + weekday(s) (e.g., "1st & 3rd Saturday" or "3rd Saturday")
  if (preferredWeeks.length > 0 && allowedDayIndexes.size > 0 && frequency !== "ONE_TIME") {
    const picked: Date[] = [];
    let year = startDate.getUTCFullYear();
    let month = startDate.getUTCMonth();
    const endYear = endDate.getUTCFullYear();
    const endMonth = endDate.getUTCMonth();
    let guard = 0;

    while ((year < endYear || (year === endYear && month <= endMonth)) && guard < 120) {
      guard += 1;
      const monthMatches = getNthWeekdaysInMonth(year, month, allowedDayIndexes, preferredWeeks);
      for (const m of monthMatches) {
        if (m.getTime() >= startDate.getTime() && m.getTime() <= endDate.getTime()) {
          picked.push(m);
        }
      }
      month += 1;
      if (month > 11) {
        month = 0;
        year += 1;
      }
    }
    return picked;
  }

  // 2) Weekly with specific allowed day(s) (e.g., "Every Saturday" or "Monday & Friday")
  if (frequency === "WEEKLY" && allowedDayIndexes.size > 0) {
    const weeklyDates: Date[] = [];
    let cursor = new Date(startDate.getTime());
    let guard = 0;
    while (cursor.getTime() <= endDate.getTime() && guard < 500) {
      guard += 1;
      if (allowedDayIndexes.has(cursor.getUTCDay())) {
        weeklyDates.push(new Date(cursor.getTime()));
      }
      cursor = addDaysUTC(cursor, 1);
    }
    return weeklyDates;
  }

  // 3) Standard frequency dates, snapped to nearest allowed weekday if constrained
  const rawDates: Date[] = [];
  let current = new Date(startDate.getTime());
  const maxIterations = 400;
  let count = 0;

  while (current.getTime() <= endDate.getTime() && count < maxIterations) {
    rawDates.push(new Date(current.getTime()));
    count += 1;

    switch (frequency) {
      case "ONE_TIME":
        count = maxIterations;
        break;
      case "EVERY_SECOND_DAY":
        current = addDaysUTC(current, 2);
        break;
      case "WEEKLY":
        current = addDaysUTC(current, 7);
        break;
      case "EVERY_15_DAYS":
        current = addDaysUTC(current, 15);
        break;
      case "TWICE_A_MONTH": {
        const secondVisit = addDaysUTC(current, 14);
        if (secondVisit.getTime() <= endDate.getTime() && count < maxIterations) {
          rawDates.push(secondVisit);
          count += 1;
        }
        current = addMonthsUTC(current, 1);
        break;
      }
      case "ONCE_A_MONTH":
        current = addMonthsUTC(current, 1);
        break;
      case "QUARTERLY":
        current = addMonthsUTC(current, 3);
        break;
      case "CUSTOM":
        current = addDaysUTC(current, Math.max(1, customIntervalDays ?? 30));
        break;
    }
  }

  if (allowedDayIndexes.size === 0) {
    return rawDates;
  }

  const deduped = new Map<string, Date>();
  for (const d of rawDates) {
    const snapped = snapToNearestAllowedDay(d, allowedDayIndexes, startDate, endDate);
    deduped.set(formatDateISO(snapped), snapped);
  }
  return Array.from(deduped.values()).sort((a, b) => a.getTime() - b.getTime());
}

function formatConstraintNote(c: VisitConstraintOptions): string | null {
  const parts: string[] = [];
  if (c.preferredDays && c.preferredDays.length > 0) {
    const shortDays = c.preferredDays.map((d) => d.slice(0, 3));
    if (c.preferredWeeks && c.preferredWeeks.length > 0) {
      parts.push(`Weeks ${c.preferredWeeks.join(",")} (${shortDays.join(", ")})`);
    } else {
      parts.push(`Only ${shortDays.join(", ")}`);
    }
  }
  if (c.preferredShift && c.preferredShift !== "ANY") {
    parts.push(`${c.preferredShift} shift`);
  }
  if (c.preferredTime) {
    parts.push(`Time: ${c.preferredTime}`);
  }
  if (c.callBeforeVisit) {
    parts.push("Call before sending technician");
  }
  if (c.constraintNotes) {
    parts.push(c.constraintNotes);
  }
  return parts.length > 0 ? parts.join(" | ") : null;
}

function buildPaymentSchedule(
  startDate: Date,
  endDate: Date,
  totalAmount: number,
  paymentFrequency: PaymentFrequency,
  customDays?: number | null
) {
  const dueDates: Date[] = [];
  let cursor = new Date(startDate.getTime());
  let guard = 0;

  while (cursor.getTime() <= endDate.getTime() && guard < 120) {
    dueDates.push(new Date(cursor.getTime()));
    guard += 1;

    if (paymentFrequency === "ONE_TIME") break;
    if (paymentFrequency === "MONTHLY") cursor = addMonthsUTC(cursor, 1);
    else if (paymentFrequency === "QUARTERLY") cursor = addMonthsUTC(cursor, 3);
    else if (paymentFrequency === "HALF_YEARLY") cursor = addMonthsUTC(cursor, 6);
    else if (paymentFrequency === "ANNUAL") cursor = addMonthsUTC(cursor, 12);
    else cursor = addDaysUTC(cursor, Math.max(1, customDays ?? 30));
  }

  const installmentCount = Math.max(1, dueDates.length);
  const perInstallment = Number((totalAmount / installmentCount).toFixed(2));

  return dueDates.map((dueDate, index) => {
    const isLast = index === installmentCount - 1;
    const allocatedBefore = perInstallment * (installmentCount - 1);
    const amountDue = isLast
      ? Number((totalAmount - allocatedBefore).toFixed(2))
      : perInstallment;

    return {
      installmentNumber: index + 1,
      dueDate,
      amountDue,
    };
  });
}

function deriveStatusFromDates(
  startDate: Date,
  endDate: Date,
  explicit?: ContractStatus
): ContractStatus {
  if (explicit) return explicit;
  const today = parseDateOnly(formatDateISO(new Date()));
  if (startDate.getTime() > today.getTime()) return "UPCOMING";
  if (endDate.getTime() < today.getTime()) return "EXPIRED";
  return "ACTIVE";
}

export async function applyAmountToSchedulesInTx(
  tx: Prisma.TransactionClient,
  contractId: string,
  paymentAmount: number
) {
  let remaining = Number(paymentAmount);
  if (remaining <= 0) return;

  const schedules = await tx.paymentSchedule.findMany({
    where: { contractId, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
    orderBy: { installmentNumber: "asc" },
  });

  for (const sched of schedules) {
    if (remaining <= 0.001) break;
    const due = Number(sched.amountDue);
    const alreadyPaid = Number(sched.amountPaid);
    const owed = Math.max(0, due - alreadyPaid);
    if (owed <= 0) continue;

    const applied = Math.min(owed, remaining);
    const nextPaid = Number((alreadyPaid + applied).toFixed(2));
    const nextStatus = nextPaid >= due - 0.005 ? "PAID" : "PARTIAL";

    await tx.paymentSchedule.update({
      where: { id: sched.id },
      data: {
        amountPaid: nextPaid,
        status: nextStatus,
      },
    });

    remaining = Number((remaining - applied).toFixed(2));
  }
}

export const contractService = {
  async list(filter: ContractListFilter = {}) {
    return contractRepo.findMany(filter);
  },

  async getById(id: string) {
    const contract = await contractRepo.findById(id);
    if (!contract) {
      throw new AppError("Contract not found", 404, "CONTRACT_NOT_FOUND");
    }
    return contract;
  },

  async create(input: CreateContractInput) {
    const startDate = parseDateOnly(input.startDate);
    const endDate = parseDateOnly(input.endDate);
    const status = deriveStatusFromDates(startDate, endDate, input.status);
    const normalizedGstin =
      input.gstApplicable && input.gstin ? input.gstin.trim().toUpperCase() : null;

    return prisma.$transaction(async (tx) => {
      let customer: { id: string; reminderEnabled: boolean };

      if (input.clientMode === "NEW") {
        const nc = input.newCustomer!;
        const reminderEnabled =
          typeof nc.reminderEnabled === "boolean"
            ? nc.reminderEnabled
            : defaultReminderForCustomerType(nc.type);

        customer = await tx.customer.create({
          data: {
            type: nc.type,
            name: nc.name.trim(),
            companyName: nc.companyName?.trim() || null,
            phone: nc.phone.trim(),
            email: nc.email?.trim() || null,
            billingAddress: nc.billingAddress?.trim() || null,
            isGstRegistered: input.gstApplicable,
            gstin: normalizedGstin,
            reminderEnabled,
            isActive: true,
          },
          select: { id: true, reminderEnabled: true },
        });
      } else {
        const existing = await tx.customer.findFirst({
          where: {
            id: input.customerId!,
            OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
          },
          select: { id: true, reminderEnabled: true },
        });
        if (!existing) {
          throw new AppError("Selected client was not found", 404, "CUSTOMER_NOT_FOUND");
        }
        if (input.gstApplicable && normalizedGstin) {
          await tx.customer.update({
            where: { id: existing.id },
            data: { isGstRegistered: true, gstin: normalizedGstin },
          });
        }
        customer = existing;
      }

      const existingCustomerSites = await tx.customerSite.findMany({
        where: { customerId: customer.id },
        select: { id: true, siteName: true, deletedAt: true },
      });
      const createdSites: { id: string }[] = [];
      for (let i = 0; i < input.sites.length; i += 1) {
        const siteInput = input.sites[i];
        const baseName = siteInput.siteName.trim();

        const existingSameName = existingCustomerSites.find(
          (s) => s.siteName.toLowerCase() === baseName.toLowerCase()
        );

        if (existingSameName && !existingSameName.deletedAt) {
          createdSites.push({ id: existingSameName.id });
        } else {
          const uniqueSiteName = existingSameName ? `${baseName} (${i + 1})` : baseName;
          const site = await tx.customerSite.create({
            data: {
              customerId: customer.id,
              siteName: uniqueSiteName,
              address: siteInput.address.trim(),
              area: siteInput.area?.trim() || null,
              city: siteInput.city?.trim() || null,
              propertyType: siteInput.propertyType,
              accessNotes: siteInput.accessNotes?.trim() || null,
              isActive: true,
            },
            select: { id: true },
          });
          createdSites.push(site);
        }
      }

      const contract = await tx.contract.create({
        data: {
          contractNumber: input.contractNumber.trim(),
          customerId: customer.id,
          siteId: createdSites[0].id,
          title: null,
          siteCount: createdSites.length,
          startDate,
          endDate,
          totalAmount: input.totalAmount,
          advanceAmount: input.advanceAmount,
          gstApplicable: input.gstApplicable,
          gstin: normalizedGstin,
          paymentFrequency: input.paymentFrequency,
          paymentFrequencyDays:
            input.paymentFrequency === "CUSTOM" ? input.paymentFrequencyDays ?? 30 : null,
          preferredDays: input.preferredDays,
          preferredWeeks: input.preferredWeeks,
          preferredShift: input.preferredShift === "ANY" ? null : input.preferredShift,
          preferredTime: input.preferredTime?.trim() || null,
          callBeforeVisit: input.callBeforeVisit,
          constraintNotes: input.constraintNotes?.trim() || null,
          status,
          terms: input.terms?.trim() || null,
          notes: input.notes?.trim() || null,
          contractSites: {
            create: createdSites.map((s) => ({ siteId: s.id })),
          },
          services: {
            create: input.services.map((svc) => ({
              serviceType: svc.serviceType.trim(),
              frequency: svc.frequency,
              customIntervalDays:
                svc.frequency === "CUSTOM" ? svc.customIntervalDays ?? 30 : null,
              visitsPerCycle: svc.visitsPerCycle,
              unitPrice: svc.unitPrice ?? null,
              notes: svc.notes?.trim() || null,
            })),
          },
        },
        include: {
          services: true,
          customer: true,
        },
      });

      const installments = buildPaymentSchedule(
        startDate,
        endDate,
        input.totalAmount,
        input.paymentFrequency,
        input.paymentFrequencyDays
      );

      if (installments.length > 0) {
        await tx.paymentSchedule.createMany({
          data: installments.map((inst) => ({
            contractId: contract.id,
            installmentNumber: inst.installmentNumber,
            dueDate: inst.dueDate,
            amountDue: inst.amountDue,
          })),
        });
      }

      if (input.advanceAmount > 0) {
        const advDate = input.advancePaymentDate
          ? parseDateOnly(input.advancePaymentDate)
          : parseDateOnly(formatDateISO(new Date()));

        await tx.payment.create({
          data: {
            customerId: customer.id,
            contractId: contract.id,
            amount: input.advanceAmount,
            paymentDate: advDate,
            paymentMethod: input.advancePaymentMethod,
            referenceNumber: input.advanceReference?.trim() || null,
            isAdvance: true,
            notes: "Initial contract advance payment",
          },
        });

        await applyAmountToSchedulesInTx(tx, contract.id, input.advanceAmount);
      }

      if (input.generateVisitsNow) {
        await this.generateVisitsInTx(tx, {
          contractId: contract.id,
          customerId: contract.customerId,
          siteIds: createdSites.map((s) => s.id),
          reminderEnabled: contract.customer.reminderEnabled,
          startDate,
          endDate,
          services: contract.services,
          constraints: {
            preferredDays: contract.preferredDays,
            preferredWeeks: contract.preferredWeeks,
            preferredShift: contract.preferredShift,
            preferredTime: contract.preferredTime,
            callBeforeVisit: contract.callBeforeVisit,
            constraintNotes: contract.constraintNotes,
          },
        });
      }

      return tx.contract.findUniqueOrThrow({
        where: { id: contract.id },
        include: {
          customer: true,
          site: true,
          contractSites: { include: { site: true } },
          services: true,
          payments: true,
          _count: { select: { visits: true, paymentSchedules: true } },
        },
      });
    });
  },

  async generateVisitsForContract(contractId: string) {
    return prisma.$transaction(async (tx) => {
      const contract = await tx.contract.findUnique({
        where: { id: contractId },
        include: {
          customer: { select: { reminderEnabled: true } },
          contractSites: { select: { siteId: true } },
          services: { where: { isActive: true } },
        },
      });

      if (!contract) {
        throw new AppError("Contract not found", 404, "CONTRACT_NOT_FOUND");
      }

      const siteIds =
        contract.contractSites.length > 0
          ? contract.contractSites.map((cs) => cs.siteId)
          : contract.siteId
            ? [contract.siteId]
            : [];

      if (siteIds.length === 0) {
        throw new AppError("Contract has no linked sites", 400, "NO_CONTRACT_SITES");
      }

      const createdCount = await this.generateVisitsInTx(tx, {
        contractId: contract.id,
        customerId: contract.customerId,
        siteIds,
        reminderEnabled: contract.customer.reminderEnabled,
        startDate: contract.startDate,
        endDate: contract.endDate,
        services: contract.services,
        constraints: {
          preferredDays: contract.preferredDays,
          preferredWeeks: contract.preferredWeeks,
          preferredShift: contract.preferredShift,
          preferredTime: contract.preferredTime,
          callBeforeVisit: contract.callBeforeVisit,
          constraintNotes: contract.constraintNotes,
        },
      });

      return { contractId: contract.id, createdCount };
    });
  },

  async generateVisitsInTx(
    tx: Prisma.TransactionClient,
    params: {
      contractId: string;
      customerId: string;
      siteIds: string[];
      reminderEnabled: boolean;
      startDate: Date;
      endDate: Date;
      services: {
        id: string;
        serviceType: string;
        frequency: ServiceFrequency;
        customIntervalDays: number | null;
      }[];
      constraints?: VisitConstraintOptions;
    }
  ): Promise<number> {
    const candidates: Prisma.ServiceVisitCreateManyInput[] = [];
    const constraintSummary = params.constraints
      ? formatConstraintNote(params.constraints)
      : null;

    for (const siteId of params.siteIds) {
      for (const svc of params.services) {
        const dates = computeVisitDates(
          params.startDate,
          params.endDate,
          svc.frequency,
          svc.customIntervalDays,
          params.constraints
        );

        for (const d of dates) {
          const iso = formatDateISO(d);
          candidates.push({
            customerId: params.customerId,
            siteId,
            contractId: params.contractId,
            contractServiceId: svc.id,
            serviceType: svc.serviceType,
            originalScheduledDate: d,
            scheduledDate: d,
            status: "SCHEDULED",
            priority: "NORMAL",
            adminNotes: constraintSummary,
            reminderScheduled: params.reminderEnabled,
            source: "CONTRACT_SCHEDULE",
            dedupeKey: `contract:${svc.id}:${siteId}:${iso}`,
          });
        }
      }
    }

    if (candidates.length === 0) return 0;

    const existing = await tx.serviceVisit.findMany({
      where: {
        dedupeKey: { in: candidates.map((c) => c.dedupeKey!).filter(Boolean) },
      },
      select: { dedupeKey: true },
    });
    const existingKeys = new Set(existing.map((e) => e.dedupeKey));
    const toInsert = candidates.filter((c) => !existingKeys.has(c.dedupeKey ?? ""));

    if (toInsert.length === 0) return 0;

    await tx.serviceVisit.createMany({ data: toInsert });
    return toInsert.length;
  },

  async updateStatus(id: string, input: UpdateContractStatusInput) {
    await this.getById(id);
    return prisma.contract.update({
      where: { id },
      data: {
        status: input.status,
        ...(input.notes !== undefined ? { notes: input.notes.trim() || null } : {}),
      },
    });
  },
};

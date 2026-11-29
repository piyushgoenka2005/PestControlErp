import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { parseDateOnly } from "@/lib/date";
import { visitRepo, type VisitFilter } from "@/server/repositories/visit.repo";
import type {
  AssignTechnicianInput,
  CarryForwardVisitInput,
  CreateVisitInput,
  UpdateVisitInput,
} from "@/server/validations/visit";

export const visitService = {
  async list(filter: Omit<VisitFilter, "date" | "fromDate" | "toDate"> & {
    dateStr?: string;
    fromDateStr?: string;
    toDateStr?: string;
  }) {
    return visitRepo.findMany({
      ...filter,
      date: filter.dateStr ? parseDateOnly(filter.dateStr) : undefined,
      fromDate: filter.fromDateStr ? parseDateOnly(filter.fromDateStr) : undefined,
      toDate: filter.toDateStr ? parseDateOnly(filter.toDateStr) : undefined,
    });
  },

  async getById(id: string) {
    const visit = await visitRepo.findById(id);
    if (!visit) {
      throw new AppError("Service visit not found", 404, "VISIT_NOT_FOUND");
    }
    return visit;
  },

  async create(input: CreateVisitInput, userId?: string) {
    const scheduledDate = parseDateOnly(input.scheduledDate);

    return prisma.$transaction(async (tx) => {
      const site = await tx.customerSite.findFirst({
        where: {
          id: input.siteId,
          customerId: input.customerId,
          OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
        },
        include: { customer: true },
      });

      if (!site || site.customer.deletedAt) {
        throw new AppError(
          "Site does not belong to the selected customer or was archived",
          400,
          "INVALID_CUSTOMER_SITE"
        );
      }

      if (input.technicianId) {
        const tech = await tx.technician.findFirst({
          where: { id: input.technicianId, isActive: true },
        });
        if (!tech) {
          throw new AppError("Selected technician not found or inactive", 404, "TECHNICIAN_NOT_FOUND");
        }
      }

      const visit = await tx.serviceVisit.create({
        data: {
          customerId: input.customerId,
          siteId: input.siteId,
          contractId: input.contractId ? input.contractId : null,
          serviceType: input.serviceType.trim(),
          originalScheduledDate: scheduledDate,
          scheduledDate,
          status: input.technicianId ? "ASSIGNED" : "SCHEDULED",
          priority: input.priority,
          adminNotes: input.adminNotes?.trim() || null,
          reminderScheduled: site.customer.reminderEnabled,
          source: "MANUAL",
        },
      });

      if (input.technicianId) {
        await tx.technicianAssignment.create({
          data: {
            visitId: visit.id,
            technicianId: input.technicianId,
            assignedById: userId ?? null,
            isCurrent: true,
          },
        });
      }

      return tx.serviceVisit.findUniqueOrThrow({
        where: { id: visit.id },
        include: {
          customer: true,
          site: true,
          assignments: {
            where: { isCurrent: true },
            include: { technician: true },
          },
        },
      });
    });
  },

  async update(id: string, input: UpdateVisitInput) {
    const existing = await this.getById(id);

    const now = new Date();
    const statusData: Record<string, unknown> = {};
    if (input.status) {
      statusData.status = input.status;
      if (input.status === "COMPLETED" && !existing.completedAt) {
        statusData.completedAt = now;
      }
      if (input.status === "CANCELLED" && !existing.cancelledAt) {
        statusData.cancelledAt = now;
      }
    }

    return prisma.serviceVisit.update({
      where: { id },
      data: {
        ...statusData,
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.completionNotes !== undefined
          ? { completionNotes: input.completionNotes.trim() || null }
          : {}),
        ...(input.cancellationReason !== undefined
          ? { cancellationReason: input.cancellationReason.trim() || null }
          : {}),
        ...(input.adminNotes !== undefined
          ? { adminNotes: input.adminNotes.trim() || null }
          : {}),
      },
    });
  },

  /**
   * Assigns a technician while preserving full assignment history.
   */
  async assignTechnician(visitId: string, input: AssignTechnicianInput, userId?: string) {
    return prisma.$transaction(async (tx) => {
      const visit = await tx.serviceVisit.findUnique({ where: { id: visitId } });
      if (!visit) {
        throw new AppError("Service visit not found", 404, "VISIT_NOT_FOUND");
      }
      if (visit.status === "COMPLETED" || visit.status === "CANCELLED") {
        throw new AppError(
          `Cannot assign technician to a ${visit.status.toLowerCase()} visit`,
          400,
          "INVALID_VISIT_STATUS"
        );
      }

      const tech = await tx.technician.findFirst({
        where: { id: input.technicianId, isActive: true },
      });
      if (!tech) {
        throw new AppError("Technician not found or inactive", 404, "TECHNICIAN_NOT_FOUND");
      }

      await tx.technicianAssignment.updateMany({
        where: { visitId, isCurrent: true },
        data: { isCurrent: false, unassignedAt: new Date() },
      });

      await tx.technicianAssignment.create({
        data: {
          visitId,
          technicianId: input.technicianId,
          assignedById: userId ?? null,
          isCurrent: true,
          notes: input.notes?.trim() || null,
        },
      });

      if (visit.status === "SCHEDULED") {
        await tx.serviceVisit.update({
          where: { id: visitId },
          data: { status: "ASSIGNED" },
        });
      }

      return tx.serviceVisit.findUniqueOrThrow({
        where: { id: visitId },
        include: {
          assignments: {
            where: { isCurrent: true },
            include: { technician: true },
          },
        },
      });
    });
  },

  /**
   * Carries forward an incomplete visit to a new date by creating a linked follow-up
   * visit while preserving the original visit record and `originalScheduledDate`.
   */
  async carryForward(visitId: string, input: CarryForwardVisitInput, userId?: string) {
    const newDate = parseDateOnly(input.newScheduledDate);

    return prisma.$transaction(async (tx) => {
      const original = await tx.serviceVisit.findUnique({
        where: { id: visitId },
        include: {
          customer: { select: { reminderEnabled: true } },
          assignments: { where: { isCurrent: true }, take: 1 },
        },
      });

      if (!original) {
        throw new AppError("Original visit not found", 404, "VISIT_NOT_FOUND");
      }
      if (original.status === "COMPLETED" || original.status === "CANCELLED") {
        throw new AppError(
          "Completed or cancelled visits cannot be carried forward",
          400,
          "INVALID_CARRY_FORWARD"
        );
      }

      if (original.status !== "INCOMPLETE") {
        await tx.serviceVisit.update({
          where: { id: original.id },
          data: { status: "INCOMPLETE" },
        });
      }

      const techId =
        input.technicianId?.trim() || original.assignments[0]?.technicianId || null;

      const nextVisit = await tx.serviceVisit.create({
        data: {
          customerId: original.customerId,
          siteId: original.siteId,
          contractId: original.contractId,
          contractServiceId: original.contractServiceId,
          serviceType: original.serviceType,
          originalScheduledDate: original.originalScheduledDate,
          scheduledDate: newDate,
          carriedForwardFromVisitId: original.id,
          status: techId ? "ASSIGNED" : "SCHEDULED",
          priority: original.priority,
          adminNotes: input.notes?.trim() || original.adminNotes,
          reminderScheduled: original.customer.reminderEnabled,
          source: original.source,
        },
      });

      if (techId) {
        await tx.technicianAssignment.create({
          data: {
            visitId: nextVisit.id,
            technicianId: techId,
            assignedById: userId ?? null,
            isCurrent: true,
          },
        });
      }

      return nextVisit;
    });
  },
};

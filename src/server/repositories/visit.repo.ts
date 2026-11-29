import { prisma } from "@/lib/prisma";
import type { Prisma, VisitStatus } from "@prisma/client";

export interface VisitFilter {
  date?: Date;
  fromDate?: Date;
  toDate?: Date;
  status?: VisitStatus;
  area?: string;
  serviceType?: string;
  technicianId?: string;
  customerId?: string;
  search?: string;
  limit?: number;
}

const visitWithRelationsInclude = {
  customer: {
    select: {
      id: true,
      name: true,
      companyName: true,
      type: true,
      phone: true,
      reminderEnabled: true,
    },
  },
  site: {
    select: {
      id: true,
      siteName: true,
      address: true,
      area: true,
      propertyType: true,
    },
  },
  assignments: {
    where: { isCurrent: true },
    include: {
      technician: {
        select: { id: true, name: true, phone: true, availabilityStatus: true },
      },
    },
    orderBy: { assignedAt: "desc" as const },
    take: 1,
  },
} satisfies Prisma.ServiceVisitInclude;

export const visitRepo = {
  async findMany(filter: VisitFilter = {}) {
    const {
      date,
      fromDate,
      toDate,
      status,
      area,
      serviceType,
      technicianId,
      customerId,
      search,
      limit = 200,
    } = filter;

    const dateWhere: Prisma.ServiceVisitWhereInput = date
      ? { scheduledDate: date }
      : fromDate || toDate
        ? {
            scheduledDate: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {};

    const where: Prisma.ServiceVisitWhereInput = {
      ...dateWhere,
      ...(status ? { status } : {}),
      ...(customerId ? { customerId } : {}),
      ...(serviceType ? { serviceType: { equals: serviceType, mode: "insensitive" } } : {}),
      ...(area
        ? { site: { area: { equals: area, mode: "insensitive" } } }
        : {}),
      ...(technicianId
        ? technicianId === "UNASSIGNED"
          ? { assignments: { none: { isCurrent: true } } }
          : { assignments: { some: { isCurrent: true, technicianId } } }
        : {}),
      ...(search
        ? {
            OR: [
              { serviceType: { contains: search, mode: "insensitive" } },
              { customer: { name: { contains: search, mode: "insensitive" } } },
              { customer: { companyName: { contains: search, mode: "insensitive" } } },
              { customer: { phone: { contains: search, mode: "insensitive" } } },
              { site: { siteName: { contains: search, mode: "insensitive" } } },
              { site: { address: { contains: search, mode: "insensitive" } } },
              { site: { area: { contains: search, mode: "insensitive" } } },
              {
                assignments: {
                  some: {
                    isCurrent: true,
                    technician: { name: { contains: search, mode: "insensitive" } },
                  },
                },
              },
            ],
          }
        : {}),
    };

    return prisma.serviceVisit.findMany({
      where,
      include: visitWithRelationsInclude,
      orderBy: [{ scheduledDate: "asc" }, { createdAt: "desc" }],
      take: limit,
    });
  },

  async findById(id: string) {
    return prisma.serviceVisit.findUnique({
      where: { id },
      include: {
        ...visitWithRelationsInclude,
        contract: { select: { id: true, contractNumber: true, title: true } },
        carriedForwardFromVisit: {
          select: { id: true, scheduledDate: true, originalScheduledDate: true, status: true },
        },
        assignments: {
          include: {
            technician: { select: { id: true, name: true, phone: true } },
          },
          orderBy: { assignedAt: "desc" },
        },
      },
    });
  },

  async distinctServiceTypes() {
    const rows = await prisma.serviceVisit.findMany({
      select: { serviceType: true },
      distinct: ["serviceType"],
      orderBy: { serviceType: "asc" },
    });
    return rows.map((r) => r.serviceType).filter(Boolean);
  },

  async recentActivity(limit = 10) {
    return prisma.serviceVisit.findMany({
      include: visitWithRelationsInclude,
      orderBy: { updatedAt: "desc" },
      take: limit,
    });
  },
};

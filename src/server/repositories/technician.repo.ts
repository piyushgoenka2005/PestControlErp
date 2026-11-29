import { prisma } from "@/lib/prisma";
import type { Prisma, TechnicianAvailability } from "@prisma/client";

export interface TechnicianListFilter {
  search?: string;
  availabilityStatus?: TechnicianAvailability;
  isActive?: boolean;
  date?: Date;
}

export const technicianRepo = {
  async findMany(filter: TechnicianListFilter = {}) {
    const { search, availabilityStatus, isActive, date } = filter;
    const where: Prisma.TechnicianWhereInput = {
      ...(availabilityStatus ? { availabilityStatus } : {}),
      ...(typeof isActive === "boolean" ? { isActive } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
              { employeeCode: { contains: search, mode: "insensitive" } },
              { baseArea: { contains: search, mode: "insensitive" } },
              { specialization: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return prisma.technician.findMany({
      where,
      include: {
        assignments: {
          where: {
            isCurrent: true,
            ...(date ? { visit: { scheduledDate: date } } : {}),
          },
          include: {
            visit: {
              select: {
                id: true,
                status: true,
                scheduledDate: true,
                serviceType: true,
                customer: { select: { name: true, companyName: true } },
                site: { select: { siteName: true, area: true } },
              },
            },
          },
        },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
  },

  async findById(id: string) {
    return prisma.technician.findUnique({
      where: { id },
      include: {
        assignments: {
          where: { isCurrent: true },
          include: {
            visit: {
              include: {
                customer: { select: { id: true, name: true, companyName: true, phone: true } },
                site: { select: { id: true, siteName: true, address: true, area: true } },
              },
            },
          },
          orderBy: { assignedAt: "desc" },
          take: 50,
        },
      },
    });
  },

  async create(data: Prisma.TechnicianCreateInput) {
    return prisma.technician.create({ data });
  },

  async update(id: string, data: Prisma.TechnicianUpdateInput) {
    return prisma.technician.update({ where: { id }, data });
  },
};

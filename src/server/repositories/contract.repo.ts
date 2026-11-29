import { prisma } from "@/lib/prisma";
import type { ContractStatus, Prisma } from "@prisma/client";

export interface ContractListFilter {
  customerId?: string;
  status?: ContractStatus;
  search?: string;
}

export const contractRepo = {
  async findMany(filter: ContractListFilter = {}) {
    const { customerId, status, search } = filter;
    const where: Prisma.ContractWhereInput = {
      ...(customerId ? { customerId } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { contractNumber: { contains: search, mode: "insensitive" } },
              { gstin: { contains: search, mode: "insensitive" } },
              { customer: { name: { contains: search, mode: "insensitive" } } },
              { customer: { companyName: { contains: search, mode: "insensitive" } } },
              {
                contractSites: {
                  some: {
                    site: {
                      OR: [
                        { siteName: { contains: search, mode: "insensitive" } },
                        { address: { contains: search, mode: "insensitive" } },
                        { area: { contains: search, mode: "insensitive" } },
                      ],
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    return prisma.contract.findMany({
      where,
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            companyName: true,
            type: true,
            phone: true,
            isGstRegistered: true,
            gstin: true,
          },
        },
        site: {
          select: { id: true, siteName: true, address: true, area: true },
        },
        contractSites: {
          include: {
            site: {
              select: {
                id: true,
                siteName: true,
                address: true,
                area: true,
                propertyType: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
        services: { orderBy: { createdAt: "asc" } },
        payments: {
          orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
        },
        paymentSchedules: {
          orderBy: { installmentNumber: "asc" },
        },
        _count: { select: { visits: true, payments: true } },
      },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });
  },

  async findById(id: string) {
    return prisma.contract.findUnique({
      where: { id },
      include: {
        customer: true,
        site: true,
        contractSites: {
          include: { site: true },
          orderBy: { createdAt: "asc" },
        },
        services: true,
        payments: { orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }] },
        paymentSchedules: { orderBy: { installmentNumber: "asc" } },
        visits: {
          orderBy: { scheduledDate: "asc" },
          take: 100,
        },
      },
    });
  },
};

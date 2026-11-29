import { prisma } from "@/lib/prisma";
import type { Prisma, PropertyType } from "@prisma/client";

export interface SiteListFilter {
  customerId?: string;
  area?: string;
  propertyType?: PropertyType;
  search?: string;
  page?: number;
  pageSize?: number;
}

const NOT_DELETED = {
  OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const siteRepo = {
  async findMany(filter: SiteListFilter = {}) {
    const { customerId, area, propertyType, search, page = 1, pageSize = 50 } = filter;
    const safeSearch = search ? escapeRegex(search) : undefined;
    const andConditions: Prisma.CustomerSiteWhereInput[] = [
      NOT_DELETED,
      { customer: NOT_DELETED },
    ];

    if (customerId) andConditions.push({ customerId });
    if (area) andConditions.push({ area: { equals: escapeRegex(area), mode: "insensitive" } });
    if (propertyType) andConditions.push({ propertyType });
    if (safeSearch) {
      andConditions.push({
        OR: [
          { siteName: { contains: safeSearch, mode: "insensitive" } },
          { address: { contains: safeSearch, mode: "insensitive" } },
          { area: { contains: safeSearch, mode: "insensitive" } },
          { city: { contains: safeSearch, mode: "insensitive" } },
          { customer: { name: { contains: safeSearch, mode: "insensitive" } } },
          { customer: { companyName: { contains: safeSearch, mode: "insensitive" } } },
        ],
      });
    }

    const where: Prisma.CustomerSiteWhereInput = { AND: andConditions };

    const [items, total] = await Promise.all([
      prisma.customerSite.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              companyName: true,
              type: true,
              phone: true,
              isActive: true,
            },
          },
          _count: {
            select: { visits: true, contracts: true },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.customerSite.count({ where }),
    ]);

    return { items, total, page, pageSize };
  },

  async findById(id: string) {
    return prisma.customerSite.findFirst({
      where: { id, ...NOT_DELETED },
      include: {
        customer: true,
        contracts: { include: { services: true }, orderBy: { startDate: "desc" } },
        visits: {
          include: {
            assignments: {
              where: { isCurrent: true },
              include: { technician: { select: { id: true, name: true } } },
              take: 1,
            },
          },
          orderBy: { scheduledDate: "desc" },
          take: 30,
        },
      },
    });
  },

  async create(data: Prisma.CustomerSiteUncheckedCreateInput) {
    return prisma.customerSite.create({
      data: { ...data, deletedAt: null },
      include: {
        customer: { select: { id: true, name: true, companyName: true } },
      },
    });
  },

  async update(id: string, data: Prisma.CustomerSiteUpdateInput) {
    return prisma.customerSite.update({
      where: { id },
      data,
    });
  },

  async distinctAreas() {
    const rows = await prisma.customerSite.findMany({
      where: { ...NOT_DELETED, area: { not: null } },
      select: { area: true },
      distinct: ["area"],
      orderBy: { area: "asc" },
    });
    return rows.map((r) => r.area).filter((a): a is string => Boolean(a && a.trim()));
  },
};

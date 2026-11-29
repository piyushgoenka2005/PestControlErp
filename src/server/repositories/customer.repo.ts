import { prisma } from "@/lib/prisma";
import type { CustomerType, Prisma } from "@prisma/client";

export interface CustomerListFilter {
  search?: string;
  type?: CustomerType;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
}

const NOT_DELETED = {
  OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const customerRepo = {
  async findMany(filter: CustomerListFilter = {}) {
    const { search, type, isActive, page = 1, pageSize = 50 } = filter;
    const safeSearch = search ? escapeRegex(search) : undefined;
    const andConditions: Prisma.CustomerWhereInput[] = [NOT_DELETED];

    if (type) andConditions.push({ type });
    if (typeof isActive === "boolean") andConditions.push({ isActive });
    if (safeSearch) {
      andConditions.push({
        OR: [
          { name: { contains: safeSearch, mode: "insensitive" } },
          { companyName: { contains: safeSearch, mode: "insensitive" } },
          { phone: { contains: safeSearch, mode: "insensitive" } },
          { email: { contains: safeSearch, mode: "insensitive" } },
          { customerCode: { contains: safeSearch, mode: "insensitive" } },
          {
            sites: {
              some: {
                AND: [
                  NOT_DELETED,
                  {
                    OR: [
                      { area: { contains: safeSearch, mode: "insensitive" } },
                      { address: { contains: safeSearch, mode: "insensitive" } },
                    ],
                  },
                ],
              },
            },
          },
        ],
      });
    }

    const where: Prisma.CustomerWhereInput = { AND: andConditions };

    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        include: {
          sites: {
            where: NOT_DELETED,
            orderBy: { createdAt: "asc" },
          },
          _count: {
            select: {
              sites: { where: NOT_DELETED },
              contracts: true,
              visits: true,
            },
          },
        },
        orderBy: [{ name: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.customer.count({ where }),
    ]);

    return { items, total, page, pageSize };
  },

  async findById(id: string) {
    return prisma.customer.findFirst({
      where: { id, ...NOT_DELETED },
      include: {
        sites: {
          where: NOT_DELETED,
          orderBy: { createdAt: "asc" },
          include: {
            _count: { select: { visits: true, contracts: true } },
          },
        },
        contracts: {
          include: {
            site: { select: { id: true, siteName: true, area: true } },
            services: true,
          },
          orderBy: { startDate: "desc" },
        },
        visits: {
          include: {
            site: { select: { id: true, siteName: true, address: true, area: true } },
            assignments: {
              where: { isCurrent: true },
              include: { technician: { select: { id: true, name: true, phone: true } } },
              take: 1,
            },
          },
          orderBy: [{ scheduledDate: "desc" }, { createdAt: "desc" }],
          take: 50,
        },
      },
    });
  },

  async countActive() {
    return prisma.customer.count({
      where: { isActive: true, ...NOT_DELETED },
    });
  },

  async createWithOptionalSite(data: {
    customer: Prisma.CustomerCreateInput;
    initialSite?: Omit<Prisma.CustomerSiteUncheckedCreateInput, "customerId">;
  }) {
    return prisma.$transaction(async (tx) => {
      const created = await tx.customer.create({
        data: { ...data.customer, deletedAt: null },
      });

      if (data.initialSite) {
        await tx.customerSite.create({
          data: {
            ...data.initialSite,
            deletedAt: null,
            customerId: created.id,
          },
        });
      }

      return tx.customer.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          sites: { where: NOT_DELETED },
        },
      });
    });
  },

  async update(id: string, data: Prisma.CustomerUpdateInput) {
    return prisma.customer.update({
      where: { id },
      data,
    });
  },

  /**
   * Soft delete / archive so financial and service history are never destroyed.
   */
  async softArchive(id: string) {
    return prisma.$transaction(async (tx) => {
      await tx.customerSite.updateMany({
        where: { customerId: id, ...NOT_DELETED },
        data: { isActive: false, deletedAt: new Date() },
      });
      return tx.customer.update({
        where: { id },
        data: { isActive: false, deletedAt: new Date() },
      });
    });
  },
};

import { prisma } from "@/lib/prisma";

export const importRepo = {
  async listBatches(limit = 25) {
    return prisma.importBatch.findMany({
      include: {
        uploadedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  async getBatchWithRows(batchId: string) {
    return prisma.importBatch.findUnique({
      where: { id: batchId },
      include: {
        uploadedBy: { select: { id: true, name: true, email: true } },
        rows: {
          orderBy: { rowNumber: "asc" },
          take: 500,
        },
      },
    });
  },
};

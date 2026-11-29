import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { formatDateISO, getTodayDateISO, parseDateOnly } from "@/lib/date";
import { applyAmountToSchedulesInTx } from "@/server/services/contract.service";
import type { RecordPaymentInput } from "@/server/validations/payment";

export const paymentService = {
  async getOverview() {
    const todayIso = getTodayDateISO();

    const [contracts, recentPayments] = await Promise.all([
      prisma.contract.findMany({
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              companyName: true,
              phone: true,
              isGstRegistered: true,
              gstin: true,
            },
          },
          services: { select: { id: true, serviceType: true } },
          payments: { orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }] },
          paymentSchedules: { orderBy: { installmentNumber: "asc" } },
        },
        orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      }),
      prisma.payment.findMany({
        include: {
          customer: { select: { id: true, name: true, companyName: true } },
          contract: { select: { id: true, contractNumber: true } },
        },
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
        take: 100,
      }),
    ]);

    let totalContractValue = 0;
    let totalReceived = 0;
    let totalOutstanding = 0;
    let totalOverdue = 0;

    const contractSummaries = contracts.map((c) => {
      const total = Number(c.totalAmount);
      const received = c.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const balance = Math.max(0, Number((total - received).toFixed(2)));

      let overdueAmount = 0;
      for (const s of c.paymentSchedules) {
        const dueIso = formatDateISO(s.dueDate);
        if (s.status !== "PAID" && s.status !== "WAIVED" && dueIso < todayIso) {
          overdueAmount += Math.max(0, Number(s.amountDue) - Number(s.amountPaid));
        }
      }
      overdueAmount = Number(overdueAmount.toFixed(2));

      totalContractValue += total;
      totalReceived += received;
      totalOutstanding += balance;
      totalOverdue += overdueAmount;

      return {
        id: c.id,
        contractNumber: c.contractNumber,
        status: c.status,
        gstApplicable: c.gstApplicable,
        gstin: c.gstin,
        paymentFrequency: c.paymentFrequency,
        startDate: formatDateISO(c.startDate),
        endDate: formatDateISO(c.endDate),
        totalAmount: total,
        advanceAmount: Number(c.advanceAmount),
        receivedAmount: Number(received.toFixed(2)),
        outstandingBalance: balance,
        overdueAmount,
        customer: c.customer,
        services: c.services.map((s) => s.serviceType),
        paymentCount: c.payments.length,
      };
    });

    return {
      totals: {
        totalContractValue: Number(totalContractValue.toFixed(2)),
        totalReceived: Number(totalReceived.toFixed(2)),
        totalOutstanding: Number(totalOutstanding.toFixed(2)),
        totalOverdue: Number(totalOverdue.toFixed(2)),
      },
      contracts: contractSummaries,
      recentPayments: recentPayments.map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        paymentDate: formatDateISO(p.paymentDate),
        paymentMethod: p.paymentMethod,
        referenceNumber: p.referenceNumber,
        isAdvance: p.isAdvance,
        notes: p.notes,
        customer: p.customer,
        contract: p.contract,
      })),
    };
  },

  async recordPayment(input: RecordPaymentInput, recordedById?: string) {
    const paymentDate = parseDateOnly(input.paymentDate);

    return prisma.$transaction(async (tx) => {
      const contract = await tx.contract.findUnique({
        where: { id: input.contractId },
        include: { payments: { select: { amount: true } } },
      });

      if (!contract) {
        throw new AppError("Contract not found", 404, "CONTRACT_NOT_FOUND");
      }

      const alreadyReceived = contract.payments.reduce(
        (sum, p) => sum + Number(p.amount),
        0
      );
      const remainingBalance = Math.max(0, Number(contract.totalAmount) - alreadyReceived);

      if (input.amount > remainingBalance + 0.01) {
        throw new AppError(
          `Payment amount (${input.amount}) exceeds remaining contract balance (${remainingBalance.toFixed(2)})`,
          400,
          "PAYMENT_EXCEEDS_BALANCE"
        );
      }

      const payment = await tx.payment.create({
        data: {
          customerId: contract.customerId,
          contractId: contract.id,
          amount: input.amount,
          paymentDate,
          paymentMethod: input.paymentMethod,
          referenceNumber: input.referenceNumber?.trim() || null,
          isAdvance: false,
          notes: input.notes?.trim() || null,
          recordedById: recordedById ?? null,
        },
      });

      await applyAmountToSchedulesInTx(tx, contract.id, input.amount);

      return payment;
    });
  },
};

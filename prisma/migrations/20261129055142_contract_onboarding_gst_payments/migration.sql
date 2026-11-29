-- AlterTable
ALTER TABLE "Contract" ADD COLUMN     "advanceAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "gstApplicable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "gstin" TEXT,
ADD COLUMN     "siteCount" INTEGER NOT NULL DEFAULT 1,
ALTER COLUMN "siteId" DROP NOT NULL,
ALTER COLUMN "title" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "gstin" TEXT,
ADD COLUMN     "isGstRegistered" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "isAdvance" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ContractSite" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContractSite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContractSite_siteId_idx" ON "ContractSite"("siteId");

-- CreateIndex
CREATE UNIQUE INDEX "ContractSite_contractId_siteId_key" ON "ContractSite"("contractId", "siteId");

-- AddForeignKey
ALTER TABLE "ContractSite" ADD CONSTRAINT "ContractSite_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractSite" ADD CONSTRAINT "ContractSite_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "CustomerSite"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

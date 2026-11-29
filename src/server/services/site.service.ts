import { AppError } from "@/lib/api-response";
import { customerRepo } from "@/server/repositories/customer.repo";
import { siteRepo, type SiteListFilter } from "@/server/repositories/site.repo";
import type { CreateSiteInput, UpdateSiteInput } from "@/server/validations/site";

function emptyToNull(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const siteService = {
  async list(filter: SiteListFilter = {}) {
    return siteRepo.findMany(filter);
  },

  async getById(id: string) {
    const site = await siteRepo.findById(id);
    if (!site) {
      throw new AppError("Site not found", 404, "SITE_NOT_FOUND");
    }
    return site;
  },

  async create(input: CreateSiteInput) {
    const customer = await customerRepo.findById(input.customerId);
    if (!customer) {
      throw new AppError("Selected customer was not found", 404, "CUSTOMER_NOT_FOUND");
    }

    return siteRepo.create({
      customerId: input.customerId,
      siteName: input.siteName.trim(),
      address: input.address.trim(),
      area: emptyToNull(input.area),
      city: emptyToNull(input.city),
      state: emptyToNull(input.state),
      postalCode: emptyToNull(input.postalCode),
      propertyType: input.propertyType,
      accessNotes: emptyToNull(input.accessNotes),
      isActive: input.isActive,
    });
  },

  async update(id: string, input: UpdateSiteInput) {
    await this.getById(id);

    return siteRepo.update(id, {
      ...(input.siteName !== undefined ? { siteName: input.siteName.trim() } : {}),
      ...(input.address !== undefined ? { address: input.address.trim() } : {}),
      ...(input.area !== undefined ? { area: emptyToNull(input.area) } : {}),
      ...(input.city !== undefined ? { city: emptyToNull(input.city) } : {}),
      ...(input.state !== undefined ? { state: emptyToNull(input.state) } : {}),
      ...(input.postalCode !== undefined ? { postalCode: emptyToNull(input.postalCode) } : {}),
      ...(input.propertyType !== undefined ? { propertyType: input.propertyType } : {}),
      ...(input.accessNotes !== undefined ? { accessNotes: emptyToNull(input.accessNotes) } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });
  },
};

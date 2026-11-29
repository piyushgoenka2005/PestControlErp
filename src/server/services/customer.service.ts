import { AppError } from "@/lib/api-response";
import { defaultReminderForCustomerType } from "@/modules/customers/constants";
import { customerRepo, type CustomerListFilter } from "@/server/repositories/customer.repo";
import type { CreateCustomerInput, UpdateCustomerInput } from "@/server/validations/customer";

function emptyToNull(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const customerService = {
  async list(filter: CustomerListFilter = {}) {
    return customerRepo.findMany(filter);
  },

  async getById(id: string) {
    const customer = await customerRepo.findById(id);
    if (!customer) {
      throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    }
    return customer;
  },

  async create(input: CreateCustomerInput) {
    const reminderEnabled =
      typeof input.reminderEnabled === "boolean"
        ? input.reminderEnabled
        : defaultReminderForCustomerType(input.type);

    return customerRepo.createWithOptionalSite({
      customer: {
        customerCode: emptyToNull(input.customerCode),
        type: input.type,
        name: input.name.trim(),
        companyName: emptyToNull(input.companyName),
        phone: input.phone.trim(),
        alternatePhone: emptyToNull(input.alternatePhone),
        email: emptyToNull(input.email),
        billingAddress: emptyToNull(input.billingAddress),
        notes: emptyToNull(input.notes),
        reminderEnabled,
        reminderHoursBefore: input.reminderHoursBefore,
        isActive: input.isActive,
      },
      initialSite: input.initialSite
        ? {
            siteName: input.initialSite.siteName.trim(),
            address: input.initialSite.address.trim(),
            area: emptyToNull(input.initialSite.area),
            city: emptyToNull(input.initialSite.city),
            propertyType: input.initialSite.propertyType,
            accessNotes: emptyToNull(input.initialSite.accessNotes),
            isActive: true,
          }
        : undefined,
    });
  },

  async update(id: string, input: UpdateCustomerInput) {
    await this.getById(id);

    return customerRepo.update(id, {
      ...(input.customerCode !== undefined
        ? { customerCode: emptyToNull(input.customerCode) }
        : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.companyName !== undefined
        ? { companyName: emptyToNull(input.companyName) }
        : {}),
      ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
      ...(input.alternatePhone !== undefined
        ? { alternatePhone: emptyToNull(input.alternatePhone) }
        : {}),
      ...(input.email !== undefined ? { email: emptyToNull(input.email) } : {}),
      ...(input.billingAddress !== undefined
        ? { billingAddress: emptyToNull(input.billingAddress) }
        : {}),
      ...(input.isGstRegistered !== undefined
        ? { isGstRegistered: input.isGstRegistered }
        : {}),
      ...(input.gstin !== undefined ? { gstin: emptyToNull(input.gstin) } : {}),
      ...(input.notes !== undefined ? { notes: emptyToNull(input.notes) } : {}),
      ...(input.reminderEnabled !== undefined
        ? { reminderEnabled: input.reminderEnabled }
        : {}),
      ...(input.reminderHoursBefore !== undefined
        ? { reminderHoursBefore: input.reminderHoursBefore }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });
  },

  async archive(id: string) {
    await this.getById(id);
    return customerRepo.softArchive(id);
  },
};

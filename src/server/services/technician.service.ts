import { AppError } from "@/lib/api-response";
import { parseDateOnly } from "@/lib/date";
import { technicianRepo, type TechnicianListFilter } from "@/server/repositories/technician.repo";
import type {
  CreateTechnicianInput,
  UpdateTechnicianInput,
} from "@/server/validations/technician";

function emptyToNull(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const technicianService = {
  async list(filter: TechnicianListFilter & { dateStr?: string } = {}) {
    const date = filter.dateStr ? parseDateOnly(filter.dateStr) : undefined;
    return technicianRepo.findMany({ ...filter, date });
  },

  async getById(id: string) {
    const technician = await technicianRepo.findById(id);
    if (!technician) {
      throw new AppError("Technician not found", 404, "TECHNICIAN_NOT_FOUND");
    }
    return technician;
  },

  async create(input: CreateTechnicianInput) {
    return technicianRepo.create({
      employeeCode: emptyToNull(input.employeeCode),
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: emptyToNull(input.email),
      specialization: emptyToNull(input.specialization),
      baseArea: emptyToNull(input.baseArea),
      availabilityStatus: input.availabilityStatus,
      isActive: input.isActive,
    });
  },

  async update(id: string, input: UpdateTechnicianInput) {
    await this.getById(id);

    return technicianRepo.update(id, {
      ...(input.employeeCode !== undefined
        ? { employeeCode: emptyToNull(input.employeeCode) }
        : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
      ...(input.email !== undefined ? { email: emptyToNull(input.email) } : {}),
      ...(input.specialization !== undefined
        ? { specialization: emptyToNull(input.specialization) }
        : {}),
      ...(input.baseArea !== undefined ? { baseArea: emptyToNull(input.baseArea) } : {}),
      ...(input.availabilityStatus !== undefined
        ? { availabilityStatus: input.availabilityStatus }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });
  },
};

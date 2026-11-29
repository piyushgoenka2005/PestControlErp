import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { hashPassword, signSessionToken, verifyPassword } from "@/lib/auth";
import type { LoginInput, SetupAdminInput } from "@/server/validations/auth";

export const authService = {
  async hasAnyUser(): Promise<boolean> {
    const count = await prisma.user.count();
    return count > 0;
  },

  async setupInitialAdmin(input: SetupAdminInput) {
    const email = input.email.toLowerCase();
    const passwordHash = await hashPassword(input.password);

    const user = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.user.count();
      if (existingCount > 0) {
        throw new AppError(
          "Initial admin setup is already complete. Please sign in.",
          409,
          "SETUP_ALREADY_COMPLETED"
        );
      }

      return tx.user.create({
        data: {
          name: input.name,
          email,
          passwordHash,
          role: "ADMIN",
          isActive: true,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
        },
      });
    });

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return { user, token };
  },

  async login(input: LoginInput) {
    const email = input.email.toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.isActive) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      token,
    };
  },
};

"use server";

import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const resetSchema = z.object({
  token: z.string().trim().min(20).max(200),
  password: z.string().min(12).max(128),
  confirmPassword: z.string().min(12).max(128),
});

export async function resetPasswordAction(formData: FormData) {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (
    !parsed.success ||
    parsed.data.password !== parsed.data.confirmPassword
  ) {
    redirect("/reset-password?error=1");
  }

  const { token, password } = parsed.data;

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  const now = new Date();
  const passwordHash = await bcrypt.hash(password, 12);

  let completed = false;

  try {
    await prisma.$transaction(async (tx) => {
      const resetToken = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          userId: true,
          expiresAt: true,
          usedAt: true,
          user: {
            select: {
              id: true,
              isActive: true,
            },
          },
        },
      });

      if (
        !resetToken ||
        resetToken.usedAt !== null ||
        resetToken.expiresAt <= now ||
        !resetToken.user.isActive
      ) {
        throw new Error("INVALID_RESET_TOKEN");
      }

      const consumed = await tx.passwordResetToken.updateMany({
        where: {
          id: resetToken.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          usedAt: now,
        },
      });

      if (consumed.count !== 1) {
        throw new Error("INVALID_RESET_TOKEN");
      }

      const updatedUser = await tx.user.updateMany({
        where: {
          id: resetToken.userId,
          isActive: true,
        },
        data: {
          passwordHash,
          sessionVersion: {
            increment: 1,
          },
        },
      });

      if (updatedUser.count !== 1) {
        throw new Error("INVALID_RESET_TOKEN");
      }

      await tx.passwordResetToken.deleteMany({
        where: {
          userId: resetToken.userId,
          id: { not: resetToken.id },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: resetToken.userId,
          action: "PASSWORD_RESET",
          entityType: "User",
          entityId: resetToken.userId,
          details: {
            method: "EMAIL_RESET",
          },
        },
      });
    });

    completed = true;
  } catch {
    completed = false;
  }

  if (completed) {
    redirect("/login?passwordReset=1");
  }

  redirect("/reset-password?error=1");
}
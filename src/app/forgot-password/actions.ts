"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  consumePasswordResetRequest,
  createPasswordResetToken,
} from "@/lib/password-reset";
import { sendPasswordResetEmail } from "@/lib/password-reset-email";

const requestSchema = z.object({
  email: z.string().trim().email().max(254),
});

export async function requestPasswordResetAction(formData: FormData) {
  const parsed = requestSchema.safeParse({
    email: formData.get("email"),
  });

  if (parsed.success) {
    const email = parsed.data.email.toLowerCase();
    let createdTokenId: string | null = null;

    try {
      const allowed = await consumePasswordResetRequest(email);

      if (allowed) {
        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            isActive: true,
          },
        });

        if (user?.isActive) {
          const { token, tokenHash } = createPasswordResetToken();

          await prisma.passwordResetToken.deleteMany({
            where: {
              userId: user.id,
              usedAt: null,
            },
          });

          const resetToken = await prisma.passwordResetToken.create({
            data: {
              tokenHash,
              userId: user.id,
              expiresAt: new Date(Date.now() + 30 * 60 * 1000),
            },
          });

          createdTokenId = resetToken.id;

          await sendPasswordResetEmail({
            to: user.email,
            token,
          });

          createdTokenId = null;
        }
      }
    } catch {
      if (createdTokenId) {
        try {
          await prisma.passwordResetToken.deleteMany({
            where: {
              id: createdTokenId,
            },
          });
        } catch {
          // Do not expose cleanup or email-delivery errors.
        }
      }

      console.error("Password reset request could not be completed.");
    }
  }

  redirect("/forgot-password?sent=1");
}
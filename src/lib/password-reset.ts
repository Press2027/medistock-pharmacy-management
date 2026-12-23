import { createHash, randomBytes, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

const MAX_REQUESTS = 10;
const WINDOW_MS = 60 * 60 * 1000;

function hashIdentifier(identifier: string) {
  const secret = process.env.AUTH_SECRET;

  if (!secret) {
    throw new Error("AUTH_SECRET is missing.");
  }

  return createHash("sha256")
    .update(`${secret}:${identifier}`)
    .digest("hex");
}

export function createPasswordResetToken() {
  const token = randomBytes(32).toString("base64url");

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  return { token, tokenHash };
}

export async function consumePasswordResetRequest(
  email: string
): Promise<boolean> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - WINDOW_MS);
  const identifierHash = hashIdentifier(`email:${email}`);

  const rows = await prisma.$queryRaw<Array<{ requestCount: number }>>`
    INSERT INTO "PasswordResetRateLimit"
      ("id", "identifierHash", "windowStartedAt", "requestCount", "updatedAt")
    VALUES
      (${randomUUID()}, ${identifierHash}, ${now}, 1, ${now})
    ON CONFLICT ("identifierHash")
    DO UPDATE SET
      "requestCount" = CASE
        WHEN "PasswordResetRateLimit"."windowStartedAt" <= ${cutoff}
        THEN 1
        ELSE "PasswordResetRateLimit"."requestCount" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "PasswordResetRateLimit"."windowStartedAt" <= ${cutoff}
        THEN ${now}
        ELSE "PasswordResetRateLimit"."windowStartedAt"
      END,
      "updatedAt" = ${now}
    RETURNING "requestCount"
  `;

  return rows.length === 1 && rows[0].requestCount <= MAX_REQUESTS;
}
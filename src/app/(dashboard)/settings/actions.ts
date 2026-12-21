
"use server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const settingsSchema = z.object({
  pharmacyName: z.string().trim().min(2, "Pharmacy name is required."),
  phone: z.string().trim().max(30).optional(),
  email: z.union([z.string().trim().email(), z.literal("")]),
  address: z.string().trim().max(300).optional(),
});

export async function savePharmacySettings(formData: FormData) {
  await requireRole(["ADMIN"]);
  const parsed = settingsSchema.safeParse({
    pharmacyName: formData.get("pharmacyName"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    address: formData.get("address"),
  });

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message || "Please check your settings."
    );
  }

  const data = parsed.data;

  await prisma.pharmacySettings.upsert({
    where: { id: "default" },
    update: {
      pharmacyName: data.pharmacyName,
      phone: data.phone || null,
      email: data.email || null,
      address: data.address || null,
    },
    create: {
      id: "default",
      pharmacyName: data.pharmacyName,
      phone: data.phone || null,
      email: data.email || null,
      address: data.address || null,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/sales");

  redirect("/settings?saved=1");
}

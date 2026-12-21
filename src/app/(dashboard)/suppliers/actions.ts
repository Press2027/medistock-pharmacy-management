
"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required"),
  contactPerson: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.union([
    z.string().trim().email("Enter a valid email address"),
    z.literal(""),
  ]),
  address: z.string().trim().optional(),
});

export async function createSupplier(formData: FormData) {
  const parsed = supplierSchema.safeParse({
    name: formData.get("name"),
    contactPerson: formData.get("contactPerson") || undefined,
    phone: formData.get("phone") || undefined,
    email: formData.get("email") || "",
    address: formData.get("address") || undefined,
  });

  if (!parsed.success) {
    throw new Error("Please check the supplier details and try again.");
  }

  const data = parsed.data;

  await prisma.supplier.create({
    data: {
      name: data.name,
      contactPerson: data.contactPerson || null,
      phone: data.phone || null,
      email: data.email || null,
      address: data.address || null,
    },
  });

  revalidatePath("/suppliers");
  redirect("/suppliers");
}

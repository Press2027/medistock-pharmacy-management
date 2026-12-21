
"use server";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const customerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required").max(120),
  phone: z.string().trim().max(30).optional(),
  email: z.union([
    z.string().trim().email("Enter a valid email address"),
    z.literal(""),
  ]),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(1000).optional(),
});

const customerIdSchema = z.string().uuid();

function parseCustomerForm(formData: FormData) {
  return customerSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone") || "",
    email: formData.get("email") || "",
    address: formData.get("address") || "",
    notes: formData.get("notes") || "",
  });
}

export async function createCustomer(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);

  const parsed = parseCustomerForm(formData);

  if (!parsed.success) {
    throw new Error("Please check the customer details and try again.");
  }

  const data = parsed.data;

  await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        name: data.name,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        notes: data.notes || null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.userId,
        action: "CREATE",
        entityType: "CUSTOMER",
        entityId: customer.id,
        details: {
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
        },
      },
    });
  });

  revalidatePath("/customers");
  revalidatePath("/sales");

  redirect("/customers");
}

export async function updateCustomer(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const parsedId = customerIdSchema.safeParse(
    formData.get("customerId")
  );

  if (!parsedId.success) {
    throw new Error("Invalid customer record.");
  }

  const parsed = parseCustomerForm(formData);

  if (!parsed.success) {
    throw new Error("Please check the customer details and try again.");
  }

  const data = parsed.data;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.customer.findUnique({
      where: { id: parsedId.data },
    });

    if (!existing) {
      throw new Error("Customer not found.");
    }

    const updated = await tx.customer.update({
      where: { id: existing.id },
      data: {
        name: data.name,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        notes: data.notes || null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.userId,
        action: "UPDATE",
        entityType: "CUSTOMER",
        entityId: updated.id,
        details: {
          previous: {
            name: existing.name,
            phone: existing.phone,
            email: existing.email,
            address: existing.address,
            notes: existing.notes,
          },
          updated: {
            name: updated.name,
            phone: updated.phone,
            email: updated.email,
            address: updated.address,
            notes: updated.notes,
          },
        },
      },
    });
  });

  revalidatePath("/customers");
  revalidatePath("/sales");

  redirect("/customers");
}

export async function toggleCustomerStatus(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const parsedId = customerIdSchema.safeParse(
    formData.get("customerId")
  );

  if (!parsedId.success) {
    throw new Error("Invalid customer record.");
  }

  await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({
      where: { id: parsedId.data },
    });

    if (!customer) {
      throw new Error("Customer not found.");
    }

    const updated = await tx.customer.update({
      where: { id: customer.id },
      data: {
        isActive: !customer.isActive,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.userId,
        action: "UPDATE",
        entityType: "CUSTOMER",
        entityId: customer.id,
        details: {
          action: "STATUS_CHANGE",
          previousStatus: customer.isActive ? "ACTIVE" : "INACTIVE",
          newStatus: updated.isActive ? "ACTIVE" : "INACTIVE",
        },
      },
    });
  });

  revalidatePath("/customers");
  revalidatePath("/sales");

  redirect("/customers");
}

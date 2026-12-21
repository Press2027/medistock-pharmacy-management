
"use server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import bcrypt from "bcryptjs";

const employeeSchema = z.object({
  name: z.string().trim().min(2, "Name must contain at least 2 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(12, "Password must contain at least 12 characters."),
  role: z.enum([
    "ADMIN",
    "MANAGER",
    "CASHIER",
    "VIEWER",
  ]),
});

const updateEmployeeSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  role: z.enum([
    "ADMIN",
    "MANAGER",
    "CASHIER",
    "VIEWER",
  ]),
});

export async function createEmployee(formData: FormData) {
    await requireRole(["ADMIN"]);
  const parsed = employeeSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid employee details.");
  }

  const { name, email, password, role } = parsed.data;

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error("An employee with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
      isActive: true,
    },
  });

  revalidatePath("/users");
  redirect("/users?created=1");
}

export async function updateEmployee(formData: FormData) {
    await requireRole(["ADMIN"]);
  const parsed = updateEmployeeSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid employee details.");
  }

  const { id, name, email, role } = parsed.data;

  const employee = await prisma.user.findUnique({
    where: { id },
  });

  if (!employee) {
    throw new Error("Employee not found.");
  }

  const existingEmail = await prisma.user.findUnique({
    where: { email },
  });

  if (existingEmail && existingEmail.id !== id) {
    throw new Error("Another employee already uses this email.");
  }

  if (employee.role === "ADMIN" && role !== "ADMIN") {
    const activeAdmins = await prisma.user.count({
      where: { role: "ADMIN", isActive: true },
    });

    if (employee.isActive && activeAdmins <= 1) {
      throw new Error("You cannot change the role of the last active administrator.");
    }
  }

  await prisma.user.update({
    where: { id },
    data: { name, email, role },
  });

  revalidatePath("/users");
  redirect("/users?updated=1");
}

export async function toggleEmployeeStatus(formData: FormData) {
    await requireRole(["ADMIN"]);
  const id = String(formData.get("id") || "");

  if (!id) {
    throw new Error("Employee ID is required.");
  }

  const employee = await prisma.user.findUnique({
    where: { id },
  });

  if (!employee) {
    throw new Error("Employee not found.");
  }

  if (employee.role === "ADMIN" && employee.isActive) {
    const activeAdmins = await prisma.user.count({
      where: { role: "ADMIN", isActive: true },
    });

    if (activeAdmins <= 1) {
      throw new Error("You cannot deactivate the last active administrator.");
    }
  }

  await prisma.user.update({
    where: { id },
    data: { isActive: !employee.isActive },
  });

  revalidatePath("/users");
  redirect("/users?statusUpdated=1");
}

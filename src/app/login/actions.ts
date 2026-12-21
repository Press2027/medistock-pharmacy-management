
"use server";

import { loginUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function loginAction(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect("/login?error=1");
  }

  const user = await loginUser(
    parsed.data.email,
    parsed.data.password
  );

  if (!user) {
    redirect("/login?error=1");
  }

  redirect("/dashboard");
}

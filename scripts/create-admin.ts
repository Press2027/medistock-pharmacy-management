
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import bcrypt from "bcryptjs";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

const adapter = new PrismaNeon({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

async function readHiddenPassword(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY) {
      reject(new Error("Run this script directly in PowerShell."));
      return;
    }

    stdout.write("Administrator password (minimum 12 characters): ");
    let password = "";

    stdin.setRawMode(true);
    stdin.resume();

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
    };

    const onData = (data: Buffer) => {
      const key = data.toString();

      if (key === "\u0003") {
        cleanup();
        reject(new Error("Setup cancelled."));
        return;
      }

      if (key === "\r" || key === "\n") {
        cleanup();
        stdout.write("\n");
        resolve(password);
        return;
      }

      if (key === "\u007f" || key === "\b") {
        password = password.slice(0, -1);
        return;
      }

      if (key >= " " && key !== "\u001b") {
        password += key;
      }
    };

    stdin.on("data", onData);
  });
}

async function main() {
  const terminal = readline.createInterface({ input: stdin, output: stdout });

  try {
    const name = (await terminal.question("Administrator name: ")).trim();
    const email = (await terminal.question("Administrator email: "))
      .trim()
      .toLowerCase();

    terminal.close();

    if (name.length < 2) {
      throw new Error("Name must contain at least 2 characters.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid email address.");
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error("An account with this email already exists.");
    }

    const password = await readHiddenPassword();

    if (password.length < 12) {
      throw new Error("Password must contain at least 12 characters.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "ADMIN",
        isActive: true,
      },
    });

    console.log("\nAdministrator account created successfully.");
    console.log(`Name: ${name}`);
    console.log(`Email: ${email}`);
    console.log("Role: ADMIN");
  } finally {
    terminal.close();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\nAdministrator setup failed:", error.message);
  process.exitCode = 1;
});

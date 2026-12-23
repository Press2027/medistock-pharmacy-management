import nodemailer from "nodemailer";

type PasswordResetEmailInput = {
  to: string;
  token: string;
};

export async function sendPasswordResetEmail({
  to,
  token,
}: PasswordResetEmailInput) {
  const host = process.env.SMTP_HOST;
  const portValue = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM;
  const appUrlValue = process.env.APP_URL;

  if (
    !host ||
    !portValue ||
    !user ||
    !password ||
    !from ||
    !appUrlValue
  ) {
    throw new Error("Password reset email configuration is incomplete.");
  }

  const port = Number(portValue);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
  }

  const appUrl = new URL(appUrlValue);

  if (
    appUrl.protocol !== "https:" &&
    appUrl.protocol !== "http:"
  ) {
    throw new Error("APP_URL must use HTTP or HTTPS.");
  }

  if (
    process.env.NODE_ENV === "production" &&
    appUrl.protocol !== "https:"
  ) {
    throw new Error("APP_URL must use HTTPS in production.");
  }

  const resetUrl = new URL("/reset-password", appUrl);
  resetUrl.searchParams.set("token", token);

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass: password,
    },
  });

  await transporter.sendMail({
    from,
    to,
    subject: "Reset your MediStock password",
    text: [
      "A password reset was requested for your MediStock account.",
      "",
      "Use the link below to choose a new password:",
      resetUrl.toString(),
      "",
      "This link expires in 30 minutes and can only be used once.",
      "",
      "If you did not request this reset, you can safely ignore this email.",
    ].join("\n"),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#334155;line-height:1.6">
        <h2 style="color:#0f766e">MediStock Password Reset</h2>
        <p>A password reset was requested for your MediStock account.</p>
        <p>Use the button below to choose a new password.</p>
        <p style="margin:28px 0">
          <a href="${resetUrl.toString()}"
             style="background:#0d9488;color:#ffffff;padding:12px 20px;text-decoration:none;border-radius:8px;font-weight:bold">
            Reset Password
          </a>
        </p>
        <p>This link expires in <strong>30 minutes</strong> and can only be used once.</p>
        <p>If you did not request this reset, you can safely ignore this email.</p>
        <p style="font-size:12px;color:#64748b">MediStock Pharmacy Management System</p>
      </div>
    `,
  });
}
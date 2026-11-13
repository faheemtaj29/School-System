/**
 * Email through the school's own mail account (SMTP). Set SMTP_HOST, SMTP_PORT, SMTP_USER,
 * SMTP_PASS and optionally SMTP_FROM in .env.local — a Gmail "app password" works fine.
 */
export function mailReady() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendMail(opts: { to: string; subject: string; text: string; attachment?: { filename: string; content: Buffer } }) {
  if (!mailReady()) throw new Error("Email is not set up yet. Add SMTP_HOST, SMTP_USER and SMTP_PASS to .env.local, then restart the server.");
  const nodemailer = (await import("nodemailer")).default;
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    attachments: opts.attachment ? [{ filename: opts.attachment.filename, content: opts.attachment.content, contentType: "application/pdf" }] : [],
  });
}

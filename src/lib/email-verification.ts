import "server-only";
import nodemailer from "nodemailer";

export function isEmailVerificationConfigured() {
  const port = Number(process.env.EMAIL_SERVER_PORT);
  return Boolean(
    process.env.EMAIL_SERVER_HOST?.trim()
      && process.env.EMAIL_SERVER_PORT?.trim()
      && Number.isInteger(port)
      && port > 0
      && port <= 65535
      && process.env.EMAIL_SERVER_USER?.trim()
      && process.env.EMAIL_SERVER_PASSWORD?.trim()
      && process.env.EMAIL_FROM?.trim()
      && process.env.NEXTAUTH_SECRET?.trim(),
  );
}

export async function sendVerificationEmail(to: string, code: string) {
  await sendEmailCode(to, code, "Kode verifikasi email TaQue", "Masukkan kode ini di halaman verifikasi TaQue.");
}

export async function sendPasswordResetCode(to: string, code: string) {
  await sendEmailCode(to, code, "Kode reset kata sandi TaQue", "Masukkan kode ini di halaman lupa kata sandi TaQue.");
}

export async function sendEmailChangeCode(to: string, code: string) {
  await sendEmailCode(to, code, "Kode perubahan email TaQue", "Masukkan kode ini untuk mengonfirmasi alamat email TaQue yang baru.");
}

async function sendEmailCode(to: string, code: string, subject: string, instruction: string) {
  if (!isEmailVerificationConfigured()) {
    throw new Error("SMTP belum dikonfigurasi untuk mengirim kode akun.");
  }

  const port = Number(process.env.EMAIL_SERVER_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("EMAIL_SERVER_PORT tidak valid.");
  }

  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_SERVER_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.EMAIL_SERVER_USER,
      pass: process.env.EMAIL_SERVER_PASSWORD,
    },
  });
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    text: `${instruction}\n\nKode: ${code}\nBerlaku selama 30 menit. Jika kamu tidak meminta kode ini, abaikan email ini.`,
    html: `<p>${instruction}</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>Kode berlaku selama 30 menit. Jika kamu tidak meminta kode ini, abaikan email ini.</p>`,
  });
}

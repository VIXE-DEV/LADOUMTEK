import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  async sendVerificationCode(email: string, code: string): Promise<void> {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT ?? '587');
    const from = process.env.EMAIL_FROM;
    if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new ServiceUnavailableException(
        'Email verification is not configured. Set SMTP_HOST, SMTP_PORT and EMAIL_FROM.',
      );
    }

    const user = process.env.SMTP_USER;
    const password = process.env.SMTP_PASSWORD;
    if ((user && !password) || (!user && password)) {
      throw new ServiceUnavailableException(
        'SMTP_USER and SMTP_PASSWORD must either both be set or both be empty.',
      );
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === 'true',
      ...(user && password ? { auth: { user, pass: password } } : {}),
    });

    await transporter.sendMail({
      from,
      to: email,
      subject: 'Code de vérification LADOUMTEK',
      text: `Votre code de vérification LADOUMTEK est ${code}. Il expire dans 10 minutes.`,
    });
  }
}

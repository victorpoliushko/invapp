import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendPasswordReset(to: string, link: string): Promise<void> {
    await this.send(
      to,
      'Reset your Invapp password',
      `<p>Someone asked to reset the password for your Invapp account.</p>
<p><a href="${link}">Set a new password</a></p>
<p>The link works for 1 hour. If it wasn't you, ignore this email and your password stays the same.</p>`,
    );
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) throw new InternalServerErrorException('Email is not configured');

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM ?? 'Invapp <onboarding@resend.dev>', to, subject, html }),
    });
    if (!res.ok) {
      this.logger.error(`Resend ${res.status}: ${await res.text()}`);
      throw new InternalServerErrorException('Could not send email');
    }
  }
}

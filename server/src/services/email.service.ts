import nodemailer from 'nodemailer';

const SMTP_CONFIGURED =
  process.env.SMTP_USER &&
  process.env.SMTP_USER !== 'REPLACE_WITH_YOUR_GMAIL' &&
  process.env.SMTP_PASS &&
  process.env.SMTP_PASS !== 'REPLACE_WITH_YOUR_GMAIL_APP_PASSWORD';

let _transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  if (process.env.BREVO_API_KEY && process.env.EMAIL_FROM) {
    return { sendMail: async (mail: any) => {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', headers: {'api-key':process.env.BREVO_API_KEY!, 'Content-Type':'application/json'},
        body: JSON.stringify({sender:{name:'Aura',email:process.env.EMAIL_FROM},to:[{email:mail.to}],subject:mail.subject,htmlContent:mail.html}),
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw Error('Email delivery unavailable');
    }};
  }
  if (process.env.NODE_ENV === 'production') throw Error('Email service is not configured');
  if (!SMTP_CONFIGURED) return null;
  if (!_transporter) {
    _transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return _transporter;
}


function baseEmailTemplate(content: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Aura</title>
</head>
<body style="margin:0;padding:0;background:#09090b;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#09090b;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#18181b;border-radius:16px;border:1px solid #27272a;overflow:hidden;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#5b21b6,#7c3aed);padding:28px 40px;">
            <table><tr>
              <td style="color:white;">
                <span style="font-size:24px;font-weight:800;letter-spacing:-0.5px;">✦ Aura</span>
              </td>
            </tr></table>
          </td>
        </tr>
        <!-- Body -->
        <tr><td style="padding:40px;">${content}</td></tr>
        <!-- Footer -->
        <tr>
          <td style="padding:24px 40px;border-top:1px solid #27272a;background:#09090b;">
            <p style="margin:0;color:#71717a;font-size:12px;text-align:center;">
              © 2025 Aura. All rights reserved.<br>
              <a href="#" style="color:#8b5cf6;text-decoration:none;">Terms</a> · 
              <a href="#" style="color:#8b5cf6;text-decoration:none;">Privacy</a> · 
              <a href="mailto:support@aura.dev" style="color:#8b5cf6;text-decoration:none;">Support</a>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
  `;
}

export async function sendVerificationEmail(email: string, name: string, otp: string): Promise<void> {
  const digits = otp.split('').map(d =>
    `<span style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:52px;background:#27272a;border:1px solid #3f3f46;border-radius:10px;font-size:24px;font-weight:700;color:#f4f4f5;margin:0 4px;">${d}</span>`
  ).join('');

  const content = `
    <h2 style="color:#f4f4f5;font-size:22px;font-weight:700;margin:0 0 8px;">Verify your email</h2>
    <p style="color:#a1a1aa;margin:0 0 32px;line-height:1.6;">Hey ${name}! Enter the code below to verify your Aura account.</p>
    <div style="text-align:center;margin:32px 0;">${digits}</div>
    <p style="color:#71717a;font-size:13px;text-align:center;margin:0;">Code expires in <strong style="color:#a1a1aa;">15 minutes</strong>. Don't share it with anyone.</p>
  `;

  const t = getTransporter();
  if (!t) { console.log('[Email] SMTP not configured — skipping verification email to', email); return; }
  await t.sendMail({
    from: `"Aura" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'Verify your Aura account',
    html: baseEmailTemplate(content),
  });
}

export async function sendPasswordResetEmail(email: string, name: string, resetUrl: string): Promise<void> {
  const content = `
    <h2 style="color:#f4f4f5;font-size:22px;font-weight:700;margin:0 0 8px;">Reset your password</h2>
    <p style="color:#a1a1aa;margin:0 0 32px;line-height:1.6;">Hey ${name}! We received a request to reset your Aura password.</p>
    <div style="text-align:center;margin:32px 0;">
      <a href="${resetUrl}" style="display:inline-block;background:#7c3aed;color:white;text-decoration:none;padding:14px 32px;border-radius:12px;font-weight:600;font-size:15px;">Reset Password</a>
    </div>
    <p style="color:#71717a;font-size:13px;text-align:center;">Link expires in 1 hour. If you didn't request this, ignore this email.</p>
  `;

  const t = getTransporter();
  if (!t) { console.log('[Email] SMTP not configured — skipping password reset email to', email); return; }
  await t.sendMail({
    from: `"Aura" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'Reset your Aura password',
    html: baseEmailTemplate(content),
  });
}

export async function sendPasswordResetOtpEmail(email: string, name: string, otp: string): Promise<void> {
  const digits = otp.split('').map(d =>
    `<span style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:52px;background:#27272a;border:1px solid #3f3f46;border-radius:10px;font-size:24px;font-weight:700;color:#f4f4f5;margin:0 4px;">${d}</span>`
  ).join('');

  const content = `
    <h2 style="color:#f4f4f5;font-size:22px;font-weight:700;margin:0 0 8px;">Reset your password</h2>
    <p style="color:#a1a1aa;margin:0 0 32px;line-height:1.6;">Hey ${name}! Use the code below to reset your Aura password. This code expires in <strong style="color:#f4f4f5;">15 minutes</strong>.</p>
    <div style="text-align:center;margin:32px 0;">${digits}</div>
    <p style="color:#71717a;font-size:13px;text-align:center;">Don't share this code with anyone. If you didn't request a password reset, you can ignore this email.</p>
  `;

  const t = getTransporter();
  if (!t) { console.log('[Email] SMTP not configured — skipping password reset OTP email to', email); return; }
  await t.sendMail({
    from: `"Aura" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'Your Aura password reset code',
    html: baseEmailTemplate(content),
  });
}

export async function sendReviewCompleteEmail(
  email: string, name: string, title: string, score: number, reviewId: string
): Promise<void> {
  const scoreColor = score >= 80 ? '#22c55e' : score >= 60 ? '#f59e0b' : '#ef4444';
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

  const content = `
    <h2 style="color:#f4f4f5;font-size:22px;font-weight:700;margin:0 0 8px;">Your code review is ready!</h2>
    <p style="color:#a1a1aa;margin:0 0 24px;line-height:1.6;">Hey ${name}! Your review of <strong style="color:#f4f4f5;">${title}</strong> is complete.</p>
    <div style="background:#27272a;border-radius:12px;padding:24px;text-align:center;margin-bottom:32px;">
      <div style="font-size:52px;font-weight:800;color:${scoreColor};">${score}</div>
      <div style="color:#71717a;font-size:14px;margin-top:4px;">out of 100</div>
    </div>
    <div style="text-align:center;">
      <a href="${clientUrl}/review/${reviewId}" style="display:inline-block;background:#7c3aed;color:white;text-decoration:none;padding:14px 32px;border-radius:12px;font-weight:600;font-size:15px;">View Full Report</a>
    </div>
  `;

  const t = getTransporter();
  if (!t) { console.log('[Email] SMTP not configured — skipping review complete email to', email); return; }
  await t.sendMail({
    from: `"Aura" <${process.env.SMTP_USER}>`,
    to: email,
    subject: `Your code review is ready — Score: ${score}/100`,
    html: baseEmailTemplate(content),
  });
}

export async function sendReviewFailedEmail(email: string, name: string, title: string): Promise<void> {
  const content = `
    <h2 style="color:#f4f4f5;font-size:22px;font-weight:700;margin:0 0 8px;">Review failed</h2>
    <p style="color:#a1a1aa;margin:0 0 24px;line-height:1.6;">Hey ${name}! Unfortunately, we couldn't complete the review of <strong style="color:#f4f4f5;">${title}</strong>.</p>
    <p style="color:#a1a1aa;margin:0 0 32px;">This may be due to an invalid ZIP file or a processing error. Please try re-uploading your project.</p>
    <div style="text-align:center;">
      <a href="${process.env.CLIENT_URL}/analyze" style="display:inline-block;background:#7c3aed;color:white;text-decoration:none;padding:14px 32px;border-radius:12px;font-weight:600;">Try Again</a>
    </div>
  `;

  const t = getTransporter();
  if (!t) { console.log('[Email] SMTP not configured — skipping review failed email to', email); return; }
  await t.sendMail({
    from: `"Aura" <${process.env.SMTP_USER}>`,
    to: email,
    subject: `Review failed — ${title}`,
    html: baseEmailTemplate(content),
  });
}

export async function sendBanEmail(email: string, name: string, reason: string): Promise<void> {
  const content = `
    <h2 style="color:#ef4444;font-size:22px;font-weight:700;margin:0 0 8px;">Account suspended</h2>
    <p style="color:#a1a1aa;margin:0 0 24px;line-height:1.6;">Hey ${name}, your Aura account has been suspended.</p>
    <div style="background:#27272a;border-radius:12px;padding:20px;margin-bottom:24px;border-left:3px solid #ef4444;">
      <p style="color:#a1a1aa;margin:0;font-size:14px;"><strong style="color:#f4f4f5;">Reason:</strong> ${reason}</p>
    </div>
    <p style="color:#71717a;font-size:13px;">If you believe this is a mistake, contact us at <a href="mailto:support@aura.dev" style="color:#8b5cf6;">support@aura.dev</a></p>
  `;

  const t = getTransporter();
  if (!t) { console.log('[Email] SMTP not configured — skipping ban email to', email); return; }
  await t.sendMail({
    from: `"Aura" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'Your Aura account has been suspended',
    html: baseEmailTemplate(content),
  });
}

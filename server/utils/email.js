const nodemailer = require('nodemailer');

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT, 10) || 587,
    secure: process.env.EMAIL_PORT === '465',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

// Base email HTML wrapper
const emailWrapper = (content) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>TheElect Connect</title>
</head>
<body style="margin:0;padding:0;background:#0d1b2a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d1b2a;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#132234;border-radius:16px;overflow:hidden;max-width:560px;width:100%;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#0096c7,#00b4d8);padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;letter-spacing:-0.5px;">
              ⚡ TheElect Connect
            </h1>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:40px;color:#e0e8f0;">
            ${content}
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:20px 40px 30px;text-align:center;color:#8a9bb0;font-size:12px;border-top:1px solid #1e3448;">
            © ${new Date().getFullYear()} TheElect Connect. All rights reserved.<br/>
            If you didn't request this, you can safely ignore this email.
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

// Button helper
const emailBtn = (url, label) =>
  `<div style="text-align:center;margin:30px 0;">
    <a href="${url}" style="background:linear-gradient(135deg,#0096c7,#00b4d8);color:#fff;text-decoration:none;padding:14px 36px;border-radius:50px;font-size:16px;font-weight:600;display:inline-block;letter-spacing:0.3px;">${label}</a>
  </div>`;

/**
 * Send email verification
 */
const sendVerifyEmail = async (user, token) => {
  const url = `${process.env.CLIENT_URL}/auth.html?action=verify-email&token=${token}`;
  const html = emailWrapper(`
    <h2 style="color:#00b4d8;margin:0 0 16px;">Verify Your Email Address</h2>
    <p style="margin:0 0 16px;line-height:1.7;">Hi <strong>${user.name}</strong>! Welcome to TheElect Connect! 🎉</p>
    <p style="margin:0 0 24px;line-height:1.7;color:#8a9bb0;">Please verify your email address to activate your account and start chatting:</p>
    ${emailBtn(url, 'Verify Email Address')}
    <p style="color:#8a9bb0;font-size:13px;margin:0;">This link expires in <strong>24 hours</strong>.<br/>Or copy this URL: <a href="${url}" style="color:#00b4d8;">${url}</a></p>
  `);

  const transporter = createTransporter();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: user.email,
    subject: '✅ Verify your TheElect Connect account',
    html,
  });
};

/**
 * Send password reset email
 */
const sendPasswordResetEmail = async (user, token) => {
  const url = `${process.env.CLIENT_URL}/auth.html?action=reset-password&token=${token}`;
  const html = emailWrapper(`
    <h2 style="color:#00b4d8;margin:0 0 16px;">Reset Your Password</h2>
    <p style="margin:0 0 16px;line-height:1.7;">Hi <strong>${user.name}</strong>,</p>
    <p style="margin:0 0 24px;line-height:1.7;color:#8a9bb0;">We received a request to reset your password. Click the button below to create a new password:</p>
    ${emailBtn(url, 'Reset Password')}
    <p style="color:#8a9bb0;font-size:13px;margin:0;">This link expires in <strong>1 hour</strong>.<br/>If you didn't request a password reset, please ignore this email — your account is safe.</p>
  `);

  const transporter = createTransporter();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: user.email,
    subject: '🔐 Reset your TheElect Connect password',
    html,
  });
};

/**
 * Send welcome email after verification
 */
const sendWelcomeEmail = async (user) => {
  const html = emailWrapper(`
    <h2 style="color:#00b4d8;margin:0 0 16px;">Welcome to TheElect Connect! 🎉</h2>
    <p style="margin:0 0 16px;line-height:1.7;">Hi <strong>${user.name}</strong>, your account is now active!</p>
    <p style="margin:0 0 24px;line-height:1.7;color:#8a9bb0;">You can now sign in and start connecting with your friends and teams in real time.</p>
    ${emailBtn(`${process.env.CLIENT_URL}/auth.html`, 'Start Chatting')}
  `);

  const transporter = createTransporter();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: user.email,
    subject: '🎉 Welcome to TheElect Connect',
    html,
  });
};

module.exports = { sendVerifyEmail, sendPasswordResetEmail, sendWelcomeEmail };

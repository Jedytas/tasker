const crypto = require('crypto');
const { Resend } = require('resend');

const getFrontendUrl = () => process.env.FRONTEND_URL || 'http://localhost:4200';

const createVerificationToken = () => crypto.randomBytes(32).toString('hex');

const createVerificationLink = (token) => `${getFrontendUrl()}/verify-email?token=${token}`;
const createResetPasswordLink = (token) => `${getFrontendUrl()}/reset-password?token=${token}`;
const createEmailChangeLink = (token) => `${getFrontendUrl()}/confirm-email-change?token=${token}`;

let resendClient = null;
const getResend = () => {
  if (!process.env.RESEND_API_KEY) return null;
  if (!resendClient) resendClient = new Resend(process.env.RESEND_API_KEY);
  return resendClient;
};

const getFromAddress = () => process.env.MAIL_FROM || 'Taskly <verify@taskly.study>';

const sendMailOrLog = async ({ to, subject, text, html, fallbackLabel, fallbackUrl }) => {
  const resend = getResend();

  if (!resend) {
    console.warn(`Mail is not configured. ${fallbackLabel} for ${to}: ${fallbackUrl}`);
    return { delivery: 'log' };
  }

  const { data, error } = await resend.emails.send({
    from: getFromAddress(),
    to,
    subject,
    text,
    html,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message || JSON.stringify(error)}`);
  }

  return { delivery: 'email', id: data && data.id };
};

const sendVerificationEmail = async ({ email, name, token }) => {
  const verificationUrl = createVerificationLink(token);
  const result = await sendMailOrLog({
    to: email,
    subject: 'Verify your email',
    text: `Hello${name ? `, ${name}` : ''}! Verify your email: ${verificationUrl}`,
    html: `<p>Hello${name ? `, ${name}` : ''}!</p><p>Please confirm your email by opening this link:</p><p><a href="${verificationUrl}">${verificationUrl}</a></p>`,
    fallbackLabel: 'Verification link',
    fallbackUrl: verificationUrl,
  });

  return { verificationUrl, delivery: result.delivery };
};

const sendPasswordResetEmail = async ({ email, name, token }) => {
  const resetUrl = createResetPasswordLink(token);
  const result = await sendMailOrLog({
    to: email,
    subject: 'Reset your password',
    text: `Hello${name ? `, ${name}` : ''}! Reset your password: ${resetUrl}`,
    html: `<p>Hello${name ? `, ${name}` : ''}!</p><p>You requested a password reset. Open this link:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
    fallbackLabel: 'Password reset link',
    fallbackUrl: resetUrl,
  });

  return { resetUrl, delivery: result.delivery };
};

const sendPasswordChangeCodeEmail = async ({ email, name, code }) => {
  const result = await sendMailOrLog({
    to: email,
    subject: 'Confirm password change',
    text: `Hello${name ? `, ${name}` : ''}! Your password change confirmation code is: ${code}`,
    html: `<p>Hello${name ? `, ${name}` : ''}!</p><p>Your 6-digit password change confirmation code is:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px;">${code}</p>`,
    fallbackLabel: 'Password change code',
    fallbackUrl: code,
  });

  return { delivery: result.delivery };
};

const sendAccountDeletionCodeEmail = async ({ email, name, code }) => {
  const result = await sendMailOrLog({
    to: email,
    subject: 'Confirm account deletion',
    text: `Hello${name ? `, ${name}` : ''}! Your account deletion confirmation code is: ${code}`,
    html: `<p>Hello${name ? `, ${name}` : ''}!</p><p>Your 6-digit account deletion confirmation code is:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px;">${code}</p><p>If you did not request account deletion, you can ignore this email.</p>`,
    fallbackLabel: 'Account deletion code',
    fallbackUrl: code,
  });

  return { delivery: result.delivery };
};

const sendEmailChangeConfirmation = async ({ email, name, newEmail, token }) => {
  const confirmationUrl = createEmailChangeLink(token);
  const result = await sendMailOrLog({
    to: email,
    subject: 'Confirm email change',
    text: `Hello${name ? `, ${name}` : ''}! Confirm changing your email to ${newEmail}: ${confirmationUrl}`,
    html: `<p>Hello${name ? `, ${name}` : ''}!</p><p>We received a request to change your email to <strong>${newEmail}</strong>.</p><p>Confirm it here:</p><p><a href="${confirmationUrl}">${confirmationUrl}</a></p>`,
    fallbackLabel: 'Email change confirmation',
    fallbackUrl: confirmationUrl,
  });

  return { confirmationUrl, delivery: result.delivery };
};

module.exports = {
  createVerificationLink,
  createVerificationToken,
  createResetPasswordLink,
  createEmailChangeLink,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPasswordChangeCodeEmail,
  sendAccountDeletionCodeEmail,
  sendEmailChangeConfirmation,
};

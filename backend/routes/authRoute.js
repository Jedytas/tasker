const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const axios = require("axios");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const TaskFeedback = require("../models/TaskFeedback");
const authMiddleware = require("../middleware/authMiddleware");
const { body, validationResult } = require('express-validator');
const {
  createVerificationToken,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPasswordChangeCodeEmail,
  sendAccountDeletionCodeEmail,
  sendEmailChangeConfirmation,
} = require('../utils/emailVerification');

const router = express.Router();
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN || "";
const TELEGRAM_BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || "";

function createTelegramLinkToken() {
  return crypto.randomBytes(24).toString("hex");
}

function verifyTelegramInitData(initData) {
  if (!TELEGRAM_BOT_TOKEN) {
    throw new Error("Telegram bot token is not configured");
  }

  if (!initData || typeof initData !== "string") {
    throw new Error("initData is required");
  }

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");

  if (!hash) {
    throw new Error("Telegram hash is missing");
  }

  params.delete("hash");

  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData")
    .update(TELEGRAM_BOT_TOKEN)
    .digest();

  const expectedHash = crypto.createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  if (expectedHash !== hash) {
    throw new Error("Telegram signature is invalid");
  }

  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate) {
    throw new Error("Telegram auth date is missing");
  }

  const authAgeSeconds = Math.floor(Date.now() / 1000) - authDate;
  if (authAgeSeconds > 24 * 60 * 60) {
    throw new Error("Telegram auth data is expired");
  }

  const rawUser = params.get("user");
  if (!rawUser) {
    throw new Error("Telegram user payload is missing");
  }

  const telegramUser = JSON.parse(rawUser);
  if (!telegramUser?.id) {
    throw new Error("Telegram user id is missing");
  }

  return telegramUser;
}

const generateTokens = (user) => {
  const accessToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const refreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: "7d" });
  return { accessToken, refreshToken };
};

router.post(
  "/register",
  body("name").notEmpty().withMessage("Name is required"),
  body("email").isEmail().withMessage("Invalid email format").notEmpty().withMessage("Email is required"),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters long"),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password } = req.body;

    try {
      let user = await User.findOne({ email });
      if (user) {
        return res.status(409).json({ message: "Mail already exists" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const verificationToken = createVerificationToken();
      user = new User({
        name,
        email,
        password: hashedPassword,
        isEmailVerified: false,
        emailVerificationToken: verificationToken,
        emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      await user.save();
      const deliveryResult = await sendVerificationEmail({ email, name, token: verificationToken });

      return res.status(201).json({
        message: "User registered successfully. Please verify your email.",
        verificationDelivery: deliveryResult.delivery,
      });
    } catch (error) {
      console.error("Error:", error);
      return res.status(400).json({ message: "Validation failed", error: error.message });
    }
  }
);

router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });

    const { accessToken, refreshToken } = generateTokens(user);
    return res.json({ accessToken, refreshToken });
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.json({ message: 'If the account exists, a password reset email has been sent' });
    }

    const resetToken = createVerificationToken();
    user.passwordResetToken = resetToken;
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const deliveryResult = await sendPasswordResetEmail({
      email: user.email,
      name: user.name,
      token: resetToken,
    });

    return res.json({
      message: 'If the account exists, a password reset email has been sent',
      resetDelivery: deliveryResult.delivery,
    });
  } catch (error) {
    console.error('Forgot Password Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    return res.status(400).json({ message: 'Token and new password are required' });
  }

  try {
    const user = await User.findOne({
      passwordResetToken: token,
      passwordResetExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Reset link is invalid or expired' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    await user.save();

    return res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset Password Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post("/refresh-token", async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) return res.status(401).json({ message: "Refresh token is required" });

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: "Invalid refresh token" });

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user);
    return res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (error) {
    return res.status(401).json({ message: "Invalid refresh token" });
  }
});

router.get("/profile", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    return res.json(user);
  } catch (error) {
    return res.status(500).json({ message: "Server error" });
  }
});

router.post('/telegram/link/request', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!TELEGRAM_BOT_USERNAME) {
      return res.status(500).json({ message: 'Telegram bot username is not configured' });
    }

    const token = createTelegramLinkToken();
    user.telegramLinkToken = token;
    user.telegramLinkExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    return res.json({
      message: 'Telegram link created',
      botUsername: TELEGRAM_BOT_USERNAME,
      deepLink: `https://t.me/${TELEGRAM_BOT_USERNAME}?start=link_${token}`,
      expiresAt: user.telegramLinkExpires,
      linked: Boolean(user.telegramId),
    });
  } catch (error) {
    console.error('Telegram Link Request Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/telegram/link/confirm', async (req, res) => {
  const { token, telegramId, username, firstName } = req.body;

  if (!token || !telegramId) {
    return res.status(400).json({ message: 'Telegram link token and telegramId are required' });
  }

  try {
    const existingTelegramUser = await User.findOne({ telegramId: String(telegramId) });
    if (existingTelegramUser) {
      return res.status(409).json({ message: 'Telegram account is already linked to another user' });
    }

    const user = await User.findOne({
      telegramLinkToken: token,
      telegramLinkExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Telegram link is invalid or expired' });
    }

    user.telegramId = String(telegramId);
    user.telegramUsername = typeof username === 'string' ? username : null;
    user.telegramFirstName = typeof firstName === 'string' ? firstName : null;
    user.telegramLinkedAt = new Date();
    user.telegramLinkToken = null;
    user.telegramLinkExpires = null;
    await user.save();

    return res.json({ message: 'Telegram account linked successfully' });
  } catch (error) {
    console.error('Telegram Link Confirm Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.delete('/telegram/unlink', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.telegramId = null;
    user.telegramUsername = null;
    user.telegramFirstName = null;
    user.telegramLinkedAt = null;
    user.telegramLinkToken = null;
    user.telegramLinkExpires = null;
    await user.save();

    const updatedUser = await User.findById(req.user.id).select('-password');
    return res.json({ message: 'Telegram account unlinked', user: updatedUser });
  } catch (error) {
    console.error('Telegram Unlink Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.delete('/personalization/reset', authMiddleware, async (req, res) => {
  try {
    await TaskFeedback.deleteMany({ user: req.user.id });

    try {
      await axios.delete(`${ML_SERVICE_URL}/personalization/${req.user.id}`, {
        timeout: 15000,
      });
    } catch (mlError) {
      console.warn('ML personalization reset failed:', mlError.message);
    }

    return res.json({ message: 'Personalization reset successfully' });
  } catch (error) {
    console.error('Personalization Reset Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/delete-account/request-code', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!user.isEmailVerified) {
      return res.status(400).json({ message: 'Email verification required' });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    user.accountDeletionCode = code;
    user.accountDeletionCodeExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const deliveryResult = await sendAccountDeletionCodeEmail({
      email: user.email,
      name: user.name,
      code,
    });

    return res.json({
      message: 'Account deletion code sent',
      codeDelivery: deliveryResult.delivery,
    });
  } catch (error) {
    console.error('Delete Account Request Code Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.delete('/delete-account/confirm', authMiddleware, async (req, res) => {
  const { password, code } = req.body;

  if (!password) {
    return res.status(400).json({ message: 'Password is required' });
  }

  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid current password' });
    }

    if (user.isEmailVerified) {
      if (!code) {
        return res.status(400).json({ message: 'Deletion code is required' });
      }

      if (!user.accountDeletionCode || !user.accountDeletionCodeExpires || user.accountDeletionCodeExpires <= new Date()) {
        return res.status(400).json({ message: 'Deletion code is invalid or expired' });
      }

      if (user.accountDeletionCode !== code) {
        return res.status(400).json({ message: 'Deletion code is invalid or expired' });
      }
    }

    await TaskFeedback.deleteMany({ user: user._id });

    try {
      await axios.delete(`${ML_SERVICE_URL}/personalization/${user._id}`, {
        timeout: 15000,
      });
    } catch (mlError) {
      console.warn('ML personalization cleanup during account deletion failed:', mlError.message);
    }

    const Task = require('../models/Task');
    await Task.deleteMany({ user: user._id });
    await User.deleteOne({ _id: user._id });

    return res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete Account Confirm Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/telegram/webapp-login', async (req, res) => {
  const { initData } = req.body;

  try {
    const telegramUser = verifyTelegramInitData(initData);
    const user = await User.findOne({ telegramId: String(telegramUser.id) });

    if (!user) {
      return res.status(404).json({ message: 'Telegram account is not linked' });
    }

    const { accessToken, refreshToken } = generateTokens(user);
    return res.json({
      accessToken,
      refreshToken,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Telegram WebApp Login Error:', error);
    return res.status(401).json({ message: error.message || 'Telegram login failed' });
  }
});

router.get('/verify-email', async (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).json({ message: 'Verification token is required' });
  }

  try {
    const user = await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Verification link is invalid or expired' });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    await user.save();

    return res.json({ message: 'Email verified successfully' });
  } catch (error) {
    console.error('Email Verification Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/verify-email/resend', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.isEmailVerified) {
      return res.json({ message: 'Email is already verified' });
    }

    const verificationToken = createVerificationToken();
    user.emailVerificationToken = verificationToken;
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const deliveryResult = await sendVerificationEmail({
      email: user.email,
      name: user.name,
      token: verificationToken,
    });

    return res.json({
      message: 'Verification email sent',
      verificationDelivery: deliveryResult.delivery,
    });
  } catch (error) {
    console.error('Resend Verification Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/confirm-email-change', async (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).json({ message: 'Email change token is required' });
  }

  try {
    const user = await User.findOne({
      emailChangeToken: token,
      emailChangeExpires: { $gt: new Date() },
    });

    if (!user || !user.pendingEmail) {
      return res.status(400).json({ message: 'Email change link is invalid or expired' });
    }

    const existingUser = await User.findOne({ email: user.pendingEmail, _id: { $ne: user._id } });
    if (existingUser) {
      return res.status(409).json({ message: 'Email already in use' });
    }

    user.email = user.pendingEmail;
    user.pendingEmail = null;
    user.emailChangeToken = null;
    user.emailChangeExpires = null;
    user.isEmailVerified = false;
    user.emailVerificationToken = createVerificationToken();
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    await sendVerificationEmail({
      email: user.email,
      name: user.name,
      token: user.emailVerificationToken,
    });

    return res.json({ message: 'Email changed successfully. Please verify your new email.' });
  } catch (error) {
    console.error('Confirm Email Change Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.patch("/profile", authMiddleware, async (req, res) => {
  const { name, email, avatar } = req.body;

  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (email && email !== user.email) {
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(409).json({ message: "Email already in use" });
      }
    }

    if (name) user.name = name;
    if (typeof avatar === 'string') {
      user.avatar = avatar || null;
    }
    if (email && email !== user.email) {
      user.pendingEmail = email;
      user.emailChangeToken = createVerificationToken();
      user.emailChangeExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    }

    await user.save();

    if (email && user.emailChangeToken) {
      await sendEmailChangeConfirmation({
        email: user.email,
        name: user.name,
        newEmail: email,
        token: user.emailChangeToken,
      });
    }

    const updatedUser = await User.findById(req.user.id).select("-password");
    return res.json({
      message: email && updatedUser.pendingEmail
        ? 'Profile updated. Confirm email change from your current email inbox.'
        : 'Profile updated successfully',
      emailChangeRequested: Boolean(email && updatedUser.pendingEmail),
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update Profile Error:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.delete('/change-email/cancel', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.pendingEmail = null;
    user.emailChangeToken = null;
    user.emailChangeExpires = null;
    await user.save();

    const updatedUser = await User.findById(req.user.id).select('-password');
    return res.json({ message: 'Email change request cancelled', user: updatedUser });
  } catch (error) {
    console.error('Cancel Email Change Error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/change-password/request-code', authMiddleware, async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (!user.isEmailVerified) {
      return res.status(403).json({ message: 'Email is not verified' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    user.passwordChangeCode = code;
    user.passwordChangeCodeExpires = new Date(Date.now() + 10 * 60 * 1000);
    user.passwordResetToken = await bcrypt.hash(newPassword, 10);

    await user.save();

    const deliveryResult = await sendPasswordChangeCodeEmail({
      email: user.email,
      name: user.name,
      code,
    });

    return res.json({
      message: 'Password change confirmation code sent',
      codeDelivery: deliveryResult.delivery,
    });
  } catch (error) {
    console.error("Change Password Code Error:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.patch('/change-password/confirm', authMiddleware, async (req, res) => {
  const { code } = req.body;

  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (!user.isEmailVerified) {
      return res.status(403).json({ message: 'Email is not verified' });
    }

    if (!user.passwordChangeCode || !user.passwordChangeCodeExpires || user.passwordChangeCodeExpires <= new Date()) {
      return res.status(400).json({ message: 'Password change code is invalid or expired' });
    }

    if (user.passwordChangeCode !== code) {
      return res.status(400).json({ message: 'Password change code is invalid or expired' });
    }

    if (!user.passwordResetToken) {
      return res.status(400).json({ message: 'Password change request not found' });
    }

    user.password = user.passwordResetToken;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.passwordChangeCode = null;
    user.passwordChangeCodeExpires = null;
    await user.save();

    return res.json({ message: "Password changed successfully" });
  } catch (error) {
    console.error("Change Password Confirm Error:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;

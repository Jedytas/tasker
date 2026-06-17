const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  avatar: { type: String, default: null },
  isEmailVerified: { type: Boolean, default: false },
  emailVerificationToken: { type: String, default: null },
  emailVerificationExpires: { type: Date, default: null },
  passwordResetToken: { type: String, default: null },
  passwordResetExpires: { type: Date, default: null },
  passwordChangeCode: { type: String, default: null },
  passwordChangeCodeExpires: { type: Date, default: null },
  accountDeletionCode: { type: String, default: null },
  accountDeletionCodeExpires: { type: Date, default: null },
  pendingEmail: { type: String, default: null },
  emailChangeToken: { type: String, default: null },
  emailChangeExpires: { type: Date, default: null },
  telegramId: { type: String, default: undefined },
  telegramUsername: { type: String, default: null },
  telegramFirstName: { type: String, default: null },
  telegramLinkedAt: { type: Date, default: null },
  telegramLinkToken: { type: String, default: null },
  telegramLinkExpires: { type: Date, default: null },
}, { timestamps: true });

UserSchema.index(
  { telegramId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      telegramId: { $type: 'string' }
    }
  }
);

module.exports = mongoose.model("user", UserSchema);

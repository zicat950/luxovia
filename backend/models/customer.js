const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    profilePhoto: { type: String, default: "" },
    password: { type: String, required: true, select: false },

    emailVerified: { type: Boolean, default: true },

    passwordResetOtpHash: {
      type: String,
      default: undefined,
      select: false
    },
    passwordResetOtpExpires: {
      type: Date,
      default: undefined,
      select: false
    },
    passwordResetOtpAttempts: {
      type: Number,
      default: 0,
      select: false
    },
    passwordResetTokenHash: {
      type: String,
      default: undefined,
      select: false
    },
    passwordResetTokenExpires: {
      type: Date,
      default: undefined,
      select: false
    }
  },
  { timestamps: true }
);

customerSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  // Registration already stores a bcrypt hash in PendingCustomer.
  // Skip hashing once when that hash is copied into Customer.
  if (this.$locals.passwordAlreadyHashed) {
    this.$locals.passwordAlreadyHashed = false;
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

const pendingCustomerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true
    },
    phone: { type: String, default: "" },

    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    otpHash: {
      type: String,
      required: true,
      select: false
    },
    otpExpires: {
      type: Date,
      required: true
    },
    otpAttempts: {
      type: Number,
      default: 0
    },
    lastOtpSentAt: {
      type: Date,
      required: true
    }
  },
  { timestamps: true }
);

pendingCustomerSchema.index(
  { otpExpires: 1 },
  { expireAfterSeconds: 86400 }
);

const Customer =
  mongoose.models.Customer ||
  mongoose.model("Customer", customerSchema);

const PendingCustomer =
  mongoose.models.PendingCustomer ||
  mongoose.model("PendingCustomer", pendingCustomerSchema);

module.exports = Customer;
module.exports.PendingCustomer = PendingCustomer;
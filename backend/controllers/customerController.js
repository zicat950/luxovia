const Customer = require("../models/customer");
const PendingCustomer = Customer.PendingCustomer;
const Order = require("../models/order");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_WAIT_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

// =====================================
// CUSTOMER FORMAT
// =====================================

const formatCustomer = (customer) => ({
  id: customer._id,
  name: customer.name,
  email: customer.email,
  phone: customer.phone || "",
  address: customer.address || "",
  profilePhoto: customer.profilePhoto || "",
  emailVerified: customer.emailVerified !== false,
  createdAt: customer.createdAt,
  updatedAt: customer.updatedAt
});

// =====================================
// GENERATE JWT TOKEN
// =====================================

const generateToken = (customer) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing");
  }

  return jwt.sign(
    { id: customer._id, type: "customer" },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// =====================================
// HASH OTP / TOKEN
// =====================================

const hashValue = (value) =>
  crypto
    .createHash("sha256")
    .update(
      `${value}${process.env.OTP_SECRET || process.env.JWT_SECRET || ""}`
    )
    .digest("hex");

// =====================================
// CREATE OTP
// =====================================

const createOtp = () => crypto.randomInt(100000, 1000000).toString();

// =====================================
// SEND OTP EMAIL USING BREVO
// =====================================

const sendOtpEmail = async (email, otp, purpose) => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || "LUXOVIA";

  if (!apiKey) {
    throw new Error("BREVO_API_KEY is not configured.");
  }

  if (!senderEmail) {
    throw new Error("BREVO_SENDER_EMAIL is not configured.");
  }

  if (typeof fetch !== "function") {
    throw new Error(
      "This server requires Node.js 18 or newer for the email service."
    );
  }

  const isRegistration = purpose === "registration";

  const subject = isRegistration
    ? "Verify your LUXOVIA account"
    : "Your LUXOVIA password reset code";

  const textContent = `Your LUXOVIA verification code is ${otp}. It expires in 5 minutes. If you did not request this, ignore this email.`;

  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:28px;color:#222">

      <h2 style="letter-spacing:3px">LUXOVIA</h2>

      <p>
        ${
          isRegistration
            ? "Use this code to verify your email address and finish creating your account."
            : "Use this code to reset your LUXOVIA password."
        }
      </p>

      <div style="font-size:32px;font-weight:700;letter-spacing:10px;padding:18px;background:#f5f3ee;text-align:center">
        ${otp}
      </div>

      <p>This code expires in 5 minutes.</p>

      <p>Never share this code with anyone.</p>

    </div>
  `;

  const response = await fetch(
    "https://api.brevo.com/v3/smtp/email",
    {
      method: "POST",

      headers: {
        "api-key": apiKey,
        accept: "application/json",
        "content-type": "application/json"
      },

      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail
        },

        to: [
          {
            email: email
          }
        ],

        subject,
        textContent,
        htmlContent
      })
    }
  );

  const responseText = await response.text();

  let result = {};

  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch (_) {
    result = {
      message: responseText
    };
  }

  if (!response.ok) {
    console.error("Brevo email API error:", {
      status: response.status,
      message:
        result.message ||
        result.code ||
        "Brevo rejected the email request."
    });

    throw new Error(
      result.message ||
      `Brevo email request failed (${response.status}).`
    );
  }

  return result;
};

// =====================================
// CUSTOMER REGISTRATION
// =====================================

exports.registerCustomer = async (req, res) => {
  try {
    const { name, email, password, phone = "" } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required."
      });
    }

    if (String(name).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid name."
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingCustomer = await Customer.exists({
      email: normalizedEmail
    });

    if (existingCustomer) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered. Please sign in."
      });
    }

    const existingPending = await PendingCustomer.findOne({
      email: normalizedEmail
    });

    if (
      existingPending &&
      Date.now() - existingPending.lastOtpSentAt.getTime() <
        RESEND_WAIT_MS
    ) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another code."
      });
    }

    const otp = createOtp();

    const passwordHash = await bcrypt.hash(String(password), 12);

    await PendingCustomer.findOneAndUpdate(
      { email: normalizedEmail },
      {
        name: String(name).trim(),
        email: normalizedEmail,
        phone: String(phone || ""),
        passwordHash,
        otpHash: hashValue(otp),
        otpExpires: new Date(Date.now() + OTP_TTL_MS),
        otpAttempts: 0,
        lastOtpSentAt: new Date()
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    try {
      await sendOtpEmail(normalizedEmail, otp, "registration");
    } catch (mailError) {
      await PendingCustomer.deleteOne({
        email: normalizedEmail
      });

      throw mailError;
    }

    return res.status(200).json({
      success: true,
      requiresOtp: true,
      message: "A verification code has been sent to your email."
    });

  } catch (error) {
    console.error("Registration OTP error:", error);

    return res.status(500).json({
      success: false,
      message:
        "Unable to send verification code. Please check Brevo sender settings and try again."
    });
  }
};

// =====================================
// VERIFY REGISTRATION OTP
// =====================================

exports.verifyRegistrationOtp = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const otp = String(req.body.otp || "").trim();

    if (!email || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Enter the six-digit verification code."
      });
    }

    const pending = await PendingCustomer.findOne({
      email
    }).select("+passwordHash +otpHash");

    if (!pending) {
      return res.status(400).json({
        success: false,
        message: "Verification request not found. Please register again."
      });
    }

    if (pending.otpExpires < new Date()) {
      await PendingCustomer.deleteOne({
        _id: pending._id
      });

      return res.status(400).json({
        success: false,
        message: "Code expired. Please register again."
      });
    }

    if (pending.otpAttempts >= MAX_OTP_ATTEMPTS) {
      await PendingCustomer.deleteOne({
        _id: pending._id
      });

      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please register again."
      });
    }

    if (hashValue(otp) !== pending.otpHash) {
      pending.otpAttempts += 1;

      await pending.save();

      return res.status(400).json({
        success: false,
        message: "Incorrect verification code."
      });
    }

    const customer = new Customer({
      name: pending.name,
      email: pending.email,
      phone: pending.phone,
      password: pending.passwordHash,
      emailVerified: true
    });

    customer.$locals.passwordAlreadyHashed = true;

    await customer.save();

    await PendingCustomer.deleteOne({
      _id: pending._id
    });

    return res.status(201).json({
      success: true,
      message: "Email verified. Your account has been created.",
      token: generateToken(customer),
      customer: formatCustomer(customer)
    });

  } catch (error) {
    console.error("Registration OTP verification error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to verify email."
    });
  }
};

// =====================================
// RESEND REGISTRATION OTP
// =====================================

exports.resendRegistrationOtp = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required."
      });
    }

    const pending = await PendingCustomer.findOne({ email });

    if (!pending) {
      return res.status(404).json({
        success: false,
        message: "Registration request not found. Please register again."
      });
    }

    if (
      Date.now() - pending.lastOtpSentAt.getTime() <
      RESEND_WAIT_MS
    ) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another code."
      });
    }

    const otp = createOtp();

    // Send the new OTP first.
    await sendOtpEmail(email, otp, "registration");

    // Update MongoDB only after Brevo accepts the email request.
    pending.otpHash = hashValue(otp);
    pending.otpExpires = new Date(Date.now() + OTP_TTL_MS);
    pending.otpAttempts = 0;
    pending.lastOtpSentAt = new Date();

    await pending.save();

    return res.json({
      success: true,
      message: "A new verification code has been sent."
    });

  } catch (error) {
    console.error("Resend registration OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to resend verification code. Please try again."
    });
  }
};

// =====================================
// CUSTOMER LOGIN
// =====================================

exports.loginCustomer = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const customer = await Customer.findOne({
      email: String(email).trim().toLowerCase()
    }).select("+password");

    if (
      !customer ||
      customer.emailVerified === false ||
      !(await bcrypt.compare(password, customer.password))
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    return res.json({
      success: true,
      message: "Login successful.",
      token: generateToken(customer),
      customer: formatCustomer(customer)
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to login."
    });
  }
};

// =====================================
// FORGOT PASSWORD - SEND OTP
// =====================================

exports.forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required."
      });
    }

    const genericMessage =
      "If an account exists for that email, a verification code has been sent.";

    const customer = await Customer.findOne({ email });

    if (!customer) {
      return res.json({
        success: true,
        message: genericMessage
      });
    }

    const otp = createOtp();

    customer.passwordResetOtpHash = hashValue(otp);

    customer.passwordResetOtpExpires = new Date(
      Date.now() + OTP_TTL_MS
    );

    customer.passwordResetOtpAttempts = 0;

    await customer.save();

    try {
      await sendOtpEmail(email, otp, "password");
    } catch (mailError) {
      customer.passwordResetOtpHash = undefined;
      customer.passwordResetOtpExpires = undefined;

      await customer.save();

      throw mailError;
    }

    return res.json({
      success: true,
      message: genericMessage
    });

  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send password reset code."
    });
  }
};

// =====================================
// VERIFY FORGOT PASSWORD OTP
// =====================================

exports.verifyPasswordOtp = async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    const otp = String(req.body.otp || "").trim();

    const customer = await Customer.findOne({
      email
    }).select(
      "+passwordResetOtpHash +passwordResetOtpExpires +passwordResetOtpAttempts"
    );

    if (!customer || !customer.passwordResetOtpHash) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code."
      });
    }

    if (customer.passwordResetOtpExpires < new Date()) {
      return res.status(400).json({
        success: false,
        message: "Code expired. Request a new code."
      });
    }

    if (customer.passwordResetOtpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Request a new code."
      });
    }

    if (
      !/^\d{6}$/.test(otp) ||
      hashValue(otp) !== customer.passwordResetOtpHash
    ) {
      customer.passwordResetOtpAttempts += 1;

      await customer.save();

      return res.status(400).json({
        success: false,
        message: "Incorrect verification code."
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    customer.passwordResetTokenHash = hashValue(resetToken);

    customer.passwordResetTokenExpires = new Date(
      Date.now() + 10 * 60 * 1000
    );

    customer.passwordResetOtpHash = undefined;
    customer.passwordResetOtpExpires = undefined;
    customer.passwordResetOtpAttempts = 0;

    await customer.save();

    return res.json({
      success: true,
      message: "Email verified. Create your new password.",
      resetToken
    });

  } catch (error) {
    console.error("Password OTP verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify code."
    });
  }
};

// =====================================
// RESET PASSWORD
// =====================================

exports.resetPassword = async (req, res) => {
  try {
    const { email, resetToken, newPassword } = req.body;

    if (
      !email ||
      !resetToken ||
      !newPassword ||
      String(newPassword).length < 8
    ) {
      return res.status(400).json({
        success: false,
        message:
          "A valid reset token and a password of at least 8 characters are required."
      });
    }

    const customer = await Customer.findOne({
      email: String(email).trim().toLowerCase()
    }).select(
      "+passwordResetTokenHash +passwordResetTokenExpires"
    );

    if (
      !customer ||
      !customer.passwordResetTokenHash ||
      customer.passwordResetTokenExpires < new Date() ||
      hashValue(resetToken) !== customer.passwordResetTokenHash
    ) {
      return res.status(400).json({
        success: false,
        message: "Password reset session is invalid or expired. Start again."
      });
    }

    customer.password = String(newPassword);

    customer.passwordResetTokenHash = undefined;
    customer.passwordResetTokenExpires = undefined;

    await customer.save();

    return res.json({
      success: true,
      message: "Password updated. You can now sign in."
    });

  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reset password."
    });
  }
};

// =====================================
// GET CUSTOMER PROFILE
// =====================================

exports.getCustomerProfile = async (req, res) => {
  try {
    const customer = await Customer.findById(req.customerId);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found."
      });
    }

    return res.json({
      success: true,
      customer: formatCustomer(customer)
    });

  } catch (error) {
    console.error("Profile fetch error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch profile."
    });
  }
};

// =====================================
// UPDATE CUSTOMER PROFILE
// =====================================

exports.updateCustomerProfile = async (req, res) => {
  try {
    const { name, phone, address, profilePhoto } = req.body;

    const customer = await Customer.findById(req.customerId);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found."
      });
    }

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid name."
        });
      }

      customer.name = name.trim();
    }

    if (phone !== undefined) {
      customer.phone = String(phone).trim();
    }

    if (address !== undefined) {
      customer.address = String(address).trim();
    }

    if (profilePhoto !== undefined) {
      if (
        typeof profilePhoto !== "string" ||
        profilePhoto.length > 2800000
      ) {
        return res.status(400).json({
          success: false,
          message: "Profile photo is invalid or exceeds 2 MB."
        });
      }

      if (
        profilePhoto &&
        !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(profilePhoto)
      ) {
        return res.status(400).json({
          success: false,
          message: "Only JPEG, PNG and WebP profile photos are allowed."
        });
      }

      customer.profilePhoto = profilePhoto;
    }

    await customer.save();

    return res.json({
      success: true,
      message: "Profile updated successfully.",
      customer: formatCustomer(customer)
    });

  } catch (error) {
    console.error("Profile update error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update profile."
    });
  }
};

// =====================================
// CHANGE CUSTOMER PASSWORD
// =====================================

exports.changeCustomerPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Both passwords are required."
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must contain at least 8 characters."
      });
    }

    const customer = await Customer.findById(
      req.customerId
    ).select("+password");

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found."
      });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      customer.password
    );

    if (!passwordMatches) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    customer.password = newPassword;

    await customer.save();

    return res.json({
      success: true,
      message: "Password changed successfully."
    });

  } catch (error) {
    console.error("Password update error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to change password."
    });
  }
};

// =====================================
// GET CUSTOMER ORDERS
// =====================================

exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      customerId: req.customerId,
      paymentStatus: "paid"
    }).sort({
      createdAt: -1
    });

    return res.json({
      success: true,
      count: orders.length,
      orders
    });

  } catch (error) {
    console.error("Customer orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch orders."
    });
  }
};

// =====================================
// GET CUSTOMER ORDER DETAILS
// =====================================

exports.getMyOrderDetails = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      customerId: req.customerId,
      paymentStatus: "paid"
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found."
      });
    }

    return res.json({
      success: true,
      order
    });

  } catch (error) {
    console.error("Order details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch order details."
    });
  }
};
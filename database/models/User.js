const mongoose = require("mongoose");

/**
 * User schema for authentication (#loginModal).
 * Supports login by email or mobile number and role-based access (Consumer / Farmer / Admin).
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email format"],
    },
    phone: {
      type: String,
      trim: true,
      match: [/^[0-9+\-\s]{10,15}$/, "Invalid mobile number"],
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required"],
      select: false, // Never return password hashes in default queries
    },
    role: {
      type: String,
      enum: ["consumer", "farmer", "admin"],
      default: "consumer",
      index: true,
    },
    defaultAddress: {
      type: String,
      trim: true,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Ensure at least one login identifier (email or phone) is provided
userSchema.pre("validate", function (next) {
  if (!this.email && !this.phone) {
    this.invalidate("email", "Either email or mobile number is required.");
  }
  next();
});

// Partial unique indexes so multiple docs can omit either email or phone
userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: "string" } } }
);
userSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: "string" } } }
);

module.exports = mongoose.model("User", userSchema);

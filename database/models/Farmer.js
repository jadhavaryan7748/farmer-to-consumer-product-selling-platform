const mongoose = require("mongoose");

/**
 * Farmer schema backing the "Meet Our Farmers" cards and #farmerForm registration modal.
 */
const farmerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null, // Linked once the farmer's login account is created/approved
    },
    name: {
      type: String,
      required: [true, "Farmer name is required"],
      trim: true,
      maxlength: 100,
    },
    phone: {
      type: String,
      required: [true, "Mobile number is required"],
      unique: true,
      trim: true,
      match: [/^[0-9+\-\s]{10,15}$/, "Invalid mobile number"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email format"],
    },
    location: {
      type: String,
      required: [true, "Village or city is required"],
      trim: true,
      maxlength: 120,
    },
    state: {
      type: String,
      trim: true,
      default: "Maharashtra",
    },
    // Mapped from the #farmerForm "Main Products" input (e.g., ["Onion", "Wheat", "Tomato"])
    specialities: {
      type: [String],
      required: [true, "At least one main product is required"],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "Provide at least one main product",
      },
    },
    specialitySummary: {
      type: String,
      trim: true,
      default: "", // Display string for farmer cards (e.g., "Vegetables & Onion")
    },
    avatar: {
      type: String,
      trim: true,
      default: "",
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

farmerSchema.index({ location: 1, verificationStatus: 1 });
farmerSchema.index({ name: "text", location: "text", specialities: "text" });

module.exports = mongoose.model("Farmer", farmerSchema);

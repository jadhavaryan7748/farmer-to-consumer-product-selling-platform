const mongoose = require("mongoose");

/**
 * Product schema backing the 16 catalog items, search bar, category filter, and price sort.
 */
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: [true, "Product slug is required"],
      unique: true,
      trim: true,
      lowercase: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category reference is required"],
      index: true,
    },
    // Denormalized category label for fast UI filtering without extra joins
    categoryName: {
      type: String,
      required: true,
      trim: true,
      enum: ["Vegetables", "Fruits", "Grains", "Pulses", "Dairy"],
      index: true,
    },
    farmer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Farmer",
      required: [true, "Farmer reference is required"],
      index: true,
    },
    // Denormalized snapshot for fast search/card rendering matching index.html
    farmerName: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      required: [true, "Product origin location is required"],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
    },
    unit: {
      type: String,
      required: [true, "Unit is required"],
      enum: ["kg", "gram", "dozen", "litre", "piece", "bundle"],
    },
    image: {
      type: String,
      required: [true, "Product image URL is required"],
      trim: true,
    },
    badge: {
      type: String,
      trim: true,
      default: "FARM FRESH",
      maxlength: 30,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
    stockQuantity: {
      type: Number,
      default: 100,
      min: [0, "Stock quantity cannot be negative"],
    },
    harvestDate: {
      type: Date,
      default: null,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Supports category filtering + price sorting (Low-to-High / High-to-Low)
productSchema.index({ isAvailable: 1, categoryName: 1, price: 1 });

// Supports the search bar matching product name, farmer name, or location
productSchema.index({
  name: "text",
  farmerName: "text",
  location: "text",
  description: "text",
});

module.exports = mongoose.model("Product", productSchema);

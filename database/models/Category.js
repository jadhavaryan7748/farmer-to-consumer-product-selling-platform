const mongoose = require("mongoose");

/**
 * Category schema backing the "Shop By Category" section and filter dropdown.
 * Prototype values: Vegetables, Fruits, Grains, Pulses, Dairy.
 */
const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      unique: true,
      trim: true,
      maxlength: 60,
    },
    slug: {
      type: String,
      required: [true, "Category slug is required"],
      unique: true,
      trim: true,
      lowercase: true,
    },
    image: {
      type: String,
      required: [true, "Category image URL is required"],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },
    displayOrder: {
      type: Number,
      default: 0,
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

categorySchema.index({ displayOrder: 1, name: 1 });

module.exports = mongoose.model("Category", categorySchema);

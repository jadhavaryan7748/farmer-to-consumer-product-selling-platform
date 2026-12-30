const mongoose = require("mongoose");

/**
 * Cart item sub-document.
 * Prices are intentionally NOT trusted from the client; compute totals from Product on read/checkout.
 */
const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, "Quantity must be at least 1"],
      default: 1,
    },
  },
  { _id: false }
);

/**
 * Cart schema backing #cartModal.
 * Supports authenticated users (by `user`) or anonymous guests (by `sessionId`).
 */
const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    sessionId: {
      type: String,
      trim: true,
      default: null,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

cartSchema.pre("validate", function (next) {
  if (!this.user && !this.sessionId) {
    this.invalidate("user", "Either user or sessionId is required for a cart.");
  }
  next();
});

cartSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { user: { $type: "objectId" } } }
);
cartSchema.index(
  { sessionId: 1 },
  { unique: true, partialFilterExpression: { sessionId: { $type: "string" } } }
);

module.exports = mongoose.model("Cart", cartSchema);

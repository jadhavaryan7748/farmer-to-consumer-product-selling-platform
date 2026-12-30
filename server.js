const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// Load database/.env first (where the project's Atlas config lives), with fallback to root .env
const dbEnvPath = path.join(__dirname, "database", ".env");
const rootEnvPath = path.join(__dirname, ".env");
require("dotenv").config({ path: fs.existsSync(dbEnvPath) ? dbEnvPath : rootEnvPath });

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { connectDB, disconnectDB } = require("./database/config/db");
const { User, Category, Farmer, Product, Cart, Order } = require("./database/models");

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "dev_only_fallback_secret_change_in_env";

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Serve only the frontend page (never expose server.js, package.json, or database/.env)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get(["/favicon.ico", "/favicon.png"], (req, res) => {
  res.status(204).end();
});

// ---------- Helpers ----------

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, JWT_SECRET, {
    expiresIn: "7d",
  });
}

function getOptionalAuthUser(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  try {
    return jwt.verify(header.slice(7), JWT_SECRET);
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const payload = getOptionalAuthUser(req);
  if (!payload) {
    return res.status(401).json({ error: "Authentication required." });
  }
  req.auth = payload;
  next();
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function generateOrderNumber() {
  const randomDigits = crypto.randomInt(100000, 999999);
  return `F2H${randomDigits}`;
}

async function resolveCartFilter(req) {
  const auth = getOptionalAuthUser(req);
  if (auth && mongoose.isValidObjectId(auth.sub)) {
    return { filter: { user: auth.sub }, userId: auth.sub, sessionId: null };
  }
  const sessionId = (req.headers["x-session-id"] || "").toString().trim();
  if (sessionId) {
    return { filter: { sessionId }, userId: null, sessionId };
  }
  return null;
}

async function formatCart(cart) {
  if (!cart) return { items: [], totalItems: 0, totalAmount: 0 };
  await cart.populate({
    path: "items.product",
    select: "name price unit image farmerName location categoryName isAvailable stockQuantity",
  });

  const validItems = [];
  let totalItems = 0;
  let totalAmount = 0;

  for (const item of cart.items) {
    if (!item.product) continue;
    const lineTotal = item.product.price * item.quantity;
    totalItems += item.quantity;
    totalAmount += lineTotal;
    validItems.push({
      productId: item.product._id,
      name: item.product.name,
      price: item.product.price,
      unit: item.product.unit,
      image: item.product.image,
      farmerName: item.product.farmerName,
      location: item.product.location,
      quantity: item.quantity,
      lineTotal,
    });
  }

  return { items: validItems, totalItems, totalAmount };
}

// ---------- Health ----------

app.get("/api/health", async (req, res) => {
  const stateMap = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
  let error = null;

  if (mongoose.connection.readyState !== 1 && process.env.MONGODB_URI) {
    try {
      await connectDB();
    } catch (err) {
      error = err.message;
    }
  } else if (!process.env.MONGODB_URI) {
    error = "MONGODB_URI environment variable is not set.";
  }

  res.status(error ? 503 : 200).json({
    status: error ? "degraded" : "ok",
    database: stateMap[mongoose.connection.readyState] || "unknown",
    hasMongoUri: Boolean(process.env.MONGODB_URI),
    ...(error ? { error } : {}),
    timestamp: new Date().toISOString(),
  });
});

// Ensure MongoDB Atlas is connected before handling any data API route (essential on Vercel serverless)
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("Database connection error:", err.message);
    res.status(503).json({ error: "Database unavailable. Check MONGODB_URI and Atlas Network Access." });
  }
});

// ---------- Categories ----------

app.get("/api/categories", async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .lean();
    res.json(categories);
  } catch (err) {
    next(err);
  }
});

// ---------- Products ----------

app.get("/api/products", async (req, res, next) => {
  try {
    const { search = "", category = "All", sort = "default" } = req.query;
    const query = { isAvailable: true };

    if (category && category !== "All") {
      query.categoryName = category;
    }

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      query.$or = [{ name: rx }, { farmerName: rx }, { location: rx }, { categoryName: rx }];
    }

    let sortObj = { createdAt: 1, _id: 1 };
    if (sort === "low") sortObj = { price: 1, name: 1 };
    if (sort === "high") sortObj = { price: -1, name: 1 };

    const products = await Product.find(query).sort(sortObj).lean();
    res.json(products);
  } catch (err) {
    next(err);
  }
});

// ---------- Farmers ----------

app.get("/api/farmers", async (req, res, next) => {
  try {
    const farmers = await Farmer.find({ isActive: true, verificationStatus: "approved" })
      .sort({ createdAt: 1 })
      .select("name location state specialities specialitySummary avatar")
      .lean();
    res.json(farmers);
  } catch (err) {
    next(err);
  }
});

app.post("/api/farmers/register", async (req, res, next) => {
  try {
    const { name, phone, email, location, products } = req.body || {};
    const specialities = String(products || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!name || !phone || !email || !location || specialities.length === 0) {
      return res.status(400).json({ error: "All farmer registration fields are required." });
    }

    const farmer = await Farmer.create({
      name: String(name).trim(),
      phone: String(phone).trim(),
      email: String(email).trim().toLowerCase(),
      location: String(location).trim(),
      specialities,
      specialitySummary: specialities.join(", "),
      verificationStatus: "pending",
    });

    res.status(201).json({
      message: "Registration submitted! Your profile is pending verification.",
      farmer: {
        id: farmer._id,
        name: farmer.name,
        location: farmer.location,
        verificationStatus: farmer.verificationStatus,
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ error: "A farmer with this email or mobile number is already registered." });
    }
    next(err);
  }
});

// ---------- Auth ----------

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { name, identifier, password, role = "Consumer" } = req.body || {};
    const trimmedId = String(identifier || "").trim();

    if (!name || !trimmedId || !password) {
      return res.status(400).json({ error: "Name, email/mobile, and password are required." });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const isEmail = trimmedId.includes("@");
    const normalizedRole = String(role).toLowerCase() === "farmer" ? "farmer" : "consumer";
    const passwordHash = await bcrypt.hash(String(password), 10);

    const user = await User.create({
      name: String(name).trim(),
      email: isEmail ? trimmedId.toLowerCase() : undefined,
      phone: !isEmail ? trimmedId : undefined,
      passwordHash,
      role: normalizedRole,
    });

    const token = signToken(user);
    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email || null,
        phone: user.phone || null,
        role: user.role,
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "An account with this email or mobile already exists." });
    }
    next(err);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const { identifier, password, role } = req.body || {};
    const trimmedId = String(identifier || "").trim();

    if (!trimmedId || !password) {
      return res.status(400).json({ error: "Email/mobile and password are required." });
    }

    const isEmail = trimmedId.includes("@");
    const lookup = isEmail ? { email: trimmedId.toLowerCase() } : { phone: trimmedId };
    const user = await User.findOne(lookup).select("+passwordHash");

    if (!user || !user.isActive) {
      return res.status(401).json({ error: "Invalid login credentials." });
    }

    if (role && user.role !== String(role).toLowerCase()) {
      return res.status(403).json({ error: `Account is registered as '${user.role}', not '${role}'.` });
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid login credentials." });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email || null,
        phone: user.phone || null,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

app.get("/api/auth/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth.sub).lean();
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json({
      id: user._id,
      name: user.name,
      email: user.email || null,
      phone: user.phone || null,
      role: user.role,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- Cart ----------

app.get("/api/cart", async (req, res, next) => {
  try {
    const target = await resolveCartFilter(req);
    if (!target) return res.json({ items: [], totalItems: 0, totalAmount: 0 });
    const cart = await Cart.findOne(target.filter);
    res.json(await formatCart(cart));
  } catch (err) {
    next(err);
  }
});

app.post("/api/cart/items", async (req, res, next) => {
  try {
    const target = await resolveCartFilter(req);
    if (!target) {
      return res.status(400).json({ error: "Missing login token or x-session-id header." });
    }

    const { productId, quantity = 1 } = req.body || {};
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ error: "Invalid productId." });
    }
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));

    const product = await Product.findById(productId).lean();
    if (!product || !product.isAvailable) {
      return res.status(404).json({ error: "Product not found or unavailable." });
    }

    let cart = await Cart.findOne(target.filter);
    if (!cart) {
      cart = new Cart({
        user: target.userId,
        sessionId: target.sessionId,
        items: [{ product: productId, quantity: qty }],
      });
    } else {
      const existing = cart.items.find((i) => i.product.toString() === String(productId));
      if (existing) existing.quantity += qty;
      else cart.items.push({ product: productId, quantity: qty });
    }

    await cart.save();
    res.json(await formatCart(cart));
  } catch (err) {
    next(err);
  }
});

app.patch("/api/cart/items/:productId", async (req, res, next) => {
  try {
    const target = await resolveCartFilter(req);
    if (!target) return res.status(400).json({ error: "Missing cart identity." });

    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ error: "Invalid productId." });
    }
    const { delta, quantity } = req.body || {};
    const cart = await Cart.findOne(target.filter);
    if (!cart) return res.json({ items: [], totalItems: 0, totalAmount: 0 });

    const idx = cart.items.findIndex((i) => i.product.toString() === productId);
    if (idx === -1) return res.json(await formatCart(cart));

    const nextQty =
      typeof quantity === "number" ? Math.floor(quantity) : cart.items[idx].quantity + Number(delta || 0);

    if (nextQty <= 0) cart.items.splice(idx, 1);
    else cart.items[idx].quantity = nextQty;

    await cart.save();
    res.json(await formatCart(cart));
  } catch (err) {
    next(err);
  }
});

app.delete("/api/cart/items/:productId", async (req, res, next) => {
  try {
    const target = await resolveCartFilter(req);
    if (!target) return res.status(400).json({ error: "Missing cart identity." });

    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ error: "Invalid productId." });
    }
    const cart = await Cart.findOne(target.filter);
    if (!cart) return res.json({ items: [], totalItems: 0, totalAmount: 0 });

    cart.items = cart.items.filter((i) => i.product.toString() !== productId);
    await cart.save();
    res.json(await formatCart(cart));
  } catch (err) {
    next(err);
  }
});

// ---------- Orders ----------

app.post("/api/orders", async (req, res, next) => {
  try {
    const target = await resolveCartFilter(req);
    const { name, phone, address, paymentMethod = "COD", items: bodyItems } = req.body || {};

    if (!name || !phone || !address) {
      return res.status(400).json({ error: "Full name, mobile number, and delivery address are required." });
    }

    let sourceItems = [];
    let cart = null;

    if (target) {
      cart = await Cart.findOne(target.filter);
      if (cart && cart.items.length > 0) {
        sourceItems = cart.items.map((i) => ({ productId: i.product.toString(), quantity: i.quantity }));
      }
    }

    if (sourceItems.length === 0 && Array.isArray(bodyItems) && bodyItems.length > 0) {
      sourceItems = bodyItems;
    }

    if (sourceItems.length === 0) {
      return res.status(400).json({ error: "Your cart is empty." });
    }

    // Recompute prices and validate availability strictly on the server
    const orderItems = [];
    let subtotal = 0;

    for (const entry of sourceItems) {
      if (!mongoose.isValidObjectId(entry.productId)) {
        return res.status(400).json({ error: "Invalid product ID in order." });
      }
      const qty = Math.max(1, Math.floor(Number(entry.quantity) || 0));
      const product = await Product.findById(entry.productId);
      if (!product || !product.isAvailable) {
        return res.status(404).json({ error: "One or more products are no longer available." });
      }
      if (product.stockQuantity < qty) {
        return res.status(400).json({
          error: `Only ${product.stockQuantity} ${product.unit} of ${product.name} left in stock.`,
        });
      }
      const lineTotal = product.price * qty;
      subtotal += lineTotal;
      orderItems.push({
        product: product._id,
        farmer: product.farmer,
        productName: product.name,
        farmerName: product.farmerName,
        unitPrice: product.price,
        unit: product.unit,
        quantity: qty,
        lineTotal,
      });
    }

    const mappedPayment = String(paymentMethod).toUpperCase().includes("ONLINE") ? "ONLINE" : "COD";
    const deliveryFee = 0;
    const totalAmount = subtotal + deliveryFee;

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      user: target ? target.userId : null,
      deliveryDetails: {
        name: String(name).trim(),
        phone: String(phone).trim(),
        address: String(address).trim(),
      },
      items: orderItems,
      subtotal,
      deliveryFee,
      totalAmount,
      paymentMethod: mappedPayment,
      paymentStatus: "pending",
      orderStatus: "placed",
    });

    // Decrement product stock after successful order creation
    for (const item of orderItems) {
      await Product.updateOne(
        { _id: item.product, stockQuantity: { $gte: item.quantity } },
        { $inc: { stockQuantity: -item.quantity } }
      );
    }

    if (cart) {
      cart.items = [];
      await cart.save();
    }

    res.status(201).json({
      orderNumber: order.orderNumber,
      customerName: order.deliveryDetails.name,
      paymentMethod: order.paymentMethod,
      totalAmount: order.totalAmount,
      orderStatus: order.orderStatus,
    });
  } catch (err) {
    next(err);
  }
});

app.get("/api/orders/mine", requireAuth, async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.auth.sub }).sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

// Fallback error handler
app.use((err, req, res, next) => {
  console.error("API error:", err.message);
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ error: "Invalid identifier format." });
  }
  if (err.name === "ValidationError") {
    const msg = Object.values(err.errors)
      .map((e) => e.message)
      .join(" ");
    return res.status(400).json({ error: msg || "Validation error." });
  }
  res.status(500).json({ error: "Internal server error." });
});

// ---------- Start Server ----------

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`FARM2HOME running at http://localhost:${PORT}`);
    console.log(`API health check: http://localhost:${PORT}/api/health`);
  });

  const shutdown = async () => {
    console.log("Shutting down server...");
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

// Run listen() locally; export Express app for Vercel serverless functions
if (require.main === module && !process.env.VERCEL) {
  start();
}

module.exports = app;

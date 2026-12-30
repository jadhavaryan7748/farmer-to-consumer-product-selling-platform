/**
 * Idempotent seed script that loads the exact categories, farmers, and 16 products
 * currently hardcoded in index.html into MongoDB Atlas.
 *
 * Usage (after installing Node.js, mongoose, and dotenv):
 *   node database/seed/seedData.js
 */
const path = require("path");
const fs = require("fs");
const dbEnvPath = path.join(__dirname, "..", ".env");
const rootEnvPath = path.join(__dirname, "..", "..", ".env");
require("dotenv").config({ path: fs.existsSync(dbEnvPath) ? dbEnvPath : rootEnvPath });
const { connectDB, disconnectDB } = require("../config/db");
const { Category, Farmer, Product } = require("../models");

const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const categoriesData = [
  {
    name: "Vegetables",
    image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500",
    displayOrder: 1,
  },
  {
    name: "Fruits",
    image: "https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=500",
    displayOrder: 2,
  },
  {
    name: "Grains",
    image: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500",
    displayOrder: 3,
  },
  {
    name: "Pulses",
    image: "https://images.unsplash.com/photo-1515543904379-3d757afe72e4?w=500",
    displayOrder: 4,
  },
  {
    name: "Dairy",
    image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?w=500",
    displayOrder: 5,
  },
];

// Demo contact values for seeding only — replace with real farmer records in production
const farmersData = [
  {
    name: "Ramesh Patil",
    phone: "9000000001",
    email: "ramesh.patil@farm2home.example",
    location: "Pandharpur",
    state: "Maharashtra",
    specialities: ["Vegetables", "Onion", "Milk"],
    specialitySummary: "Vegetables & Onion",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200",
    verificationStatus: "approved",
  },
  {
    name: "Suresh Jadhav",
    phone: "9000000002",
    email: "suresh.jadhav@farm2home.example",
    location: "Solapur",
    state: "Maharashtra",
    specialities: ["Wheat", "Grains", "Rice"],
    specialitySummary: "Wheat & Grains",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200",
    verificationStatus: "approved",
  },
  {
    name: "Ganesh Shinde",
    phone: "9000000003",
    email: "ganesh.shinde@farm2home.example",
    location: "Sangli",
    state: "Maharashtra",
    specialities: ["Fruits", "Pulses"],
    specialitySummary: "Fruits & Pulses",
    avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200",
    verificationStatus: "approved",
  },
];

const productsData = [
  { name: "Fresh Tomatoes", category: "Vegetables", price: 30, unit: "kg", farmer: "Ramesh Patil", location: "Pandharpur", image: "https://images.unsplash.com/photo-1546094096-0df4bcaaa337?w=600" },
  { name: "Fresh Potatoes", category: "Vegetables", price: 25, unit: "kg", farmer: "Suresh Jadhav", location: "Solapur", image: "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=600" },
  { name: "Red Onions", category: "Vegetables", price: 35, unit: "kg", farmer: "Ramesh Patil", location: "Pandharpur", image: "https://images.unsplash.com/photo-1508747703725-719777637510?w=600" },
  { name: "Fresh Carrots", category: "Vegetables", price: 40, unit: "kg", farmer: "Ganesh Shinde", location: "Sangli", image: "https://images.unsplash.com/photo-1445282768818-728615cc910a?w=600" },
  { name: "Fresh Apples", category: "Fruits", price: 120, unit: "kg", farmer: "Ganesh Shinde", location: "Sangli", image: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=600" },
  { name: "Ripe Bananas", category: "Fruits", price: 50, unit: "dozen", farmer: "Ganesh Shinde", location: "Sangli", image: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=600" },
  { name: "Fresh Mangoes", category: "Fruits", price: 90, unit: "kg", farmer: "Ramesh Patil", location: "Pandharpur", image: "https://images.unsplash.com/photo-1553279768-865429fa0078?w=600" },
  { name: "Green Grapes", category: "Fruits", price: 80, unit: "kg", farmer: "Ganesh Shinde", location: "Sangli", image: "https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=600" },
  { name: "Wheat", category: "Grains", price: 35, unit: "kg", farmer: "Suresh Jadhav", location: "Solapur", image: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=600" },
  { name: "Basmati Rice", category: "Grains", price: 75, unit: "kg", farmer: "Suresh Jadhav", location: "Solapur", image: "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600" },
  { name: "Fresh Chickpeas", category: "Pulses", price: 95, unit: "kg", farmer: "Ganesh Shinde", location: "Sangli", image: "https://images.unsplash.com/photo-1515543904379-3d757afe72e4?w=600" },
  { name: "Toor Dal", category: "Pulses", price: 130, unit: "kg", farmer: "Suresh Jadhav", location: "Solapur", image: "https://images.unsplash.com/photo-1515543904379-3d757afe72e4?w=600" },
  { name: "Fresh Milk", category: "Dairy", price: 35, unit: "litre", farmer: "Ramesh Patil", location: "Pandharpur", image: "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=600" },
  { name: "Fresh Cauliflower", category: "Vegetables", price: 40, unit: "piece", farmer: "Suresh Jadhav", location: "Solapur", image: "https://images.unsplash.com/photo-1568584711075-3d021a7c3ca3?w=600" },
  { name: "Green Capsicum", category: "Vegetables", price: 50, unit: "kg", farmer: "Ramesh Patil", location: "Pandharpur", image: "https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?w=600" },
  { name: "Fresh Papaya", category: "Fruits", price: 45, unit: "kg", farmer: "Ganesh Shinde", location: "Sangli", image: "https://images.unsplash.com/photo-1517282009859-f000ec3b26fe?w=600" },
];

async function seed() {
  await connectDB();

  try {
    // 1. Seed categories
    const categoryMap = new Map();
    for (const cat of categoriesData) {
      const slug = slugify(cat.name);
      const doc = await Category.findOneAndUpdate(
        { slug },
        { $set: { ...cat, slug } },
        { upsert: true, new: true, runValidators: true }
      );
      categoryMap.set(cat.name, doc._id);
    }
    console.log(`Seeded ${categoryMap.size} categories.`);

    // 2. Seed farmers
    const farmerMap = new Map();
    for (const farmer of farmersData) {
      const doc = await Farmer.findOneAndUpdate(
        { email: farmer.email },
        { $set: farmer },
        { upsert: true, new: true, runValidators: true }
      );
      farmerMap.set(farmer.name, doc._id);
    }
    console.log(`Seeded ${farmerMap.size} farmers.`);

    // 3. Seed products
    for (const item of productsData) {
      const slug = slugify(item.name);
      const categoryId = categoryMap.get(item.category);
      const farmerId = farmerMap.get(item.farmer);

      await Product.findOneAndUpdate(
        { slug },
        {
          $set: {
            name: item.name,
            slug,
            category: categoryId,
            categoryName: item.category,
            farmer: farmerId,
            farmerName: item.farmer,
            location: item.location,
            price: item.price,
            currency: "INR",
            unit: item.unit,
            image: item.image,
            badge: "FARM FRESH",
            isAvailable: true,
          },
        },
        { upsert: true, new: true, runValidators: true }
      );
    }
    console.log(`Seeded ${productsData.length} products.`);
  } finally {
    await disconnectDB();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

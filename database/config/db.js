const mongoose = require("mongoose");

/**
 * Connects to MongoDB Atlas using the MONGODB_URI environment variable.
 * Compatible with Mongoose 7/8/9 (no deprecated parser/topology options).
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Add your MongoDB Atlas connection string to database/.env (or root .env)."
    );
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10,
    });

    console.log(
      `MongoDB Atlas connected: host=${conn.connection.host}, db=${conn.connection.name}`
    );
    return conn;
  } catch (error) {
    console.error("MongoDB Atlas connection failed:", error.message);
    process.exit(1);
  }
}

async function disconnectDB() {
  await mongoose.connection.close();
  console.log("MongoDB Atlas connection closed.");
}

module.exports = { connectDB, disconnectDB };

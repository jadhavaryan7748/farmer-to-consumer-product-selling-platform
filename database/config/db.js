const mongoose = require("mongoose");

// Cache connection across warm serverless invocations (e.g., Vercel)
const globalCache = globalThis.__farm2homeMongoose || { conn: null, promise: null };
globalThis.__farm2homeMongoose = globalCache;

/**
 * Connects to MongoDB Atlas using the MONGODB_URI environment variable.
 * Safe for both local Node servers and serverless environments (never calls process.exit).
 */
async function connectDB() {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Add it to database/.env locally or to Vercel Project Settings -> Environment Variables."
    );
  }

  if (!globalCache.promise) {
    globalCache.promise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10,
      })
      .then((conn) => {
        console.log(
          `MongoDB Atlas connected: host=${conn.connection.host}, db=${conn.connection.name}`
        );
        return conn;
      })
      .catch((error) => {
        globalCache.promise = null;
        throw error;
      });
  }

  globalCache.conn = await globalCache.promise;
  return globalCache.conn;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    globalCache.conn = null;
    globalCache.promise = null;
    console.log("MongoDB Atlas connection closed.");
  }
}

module.exports = { connectDB, disconnectDB };

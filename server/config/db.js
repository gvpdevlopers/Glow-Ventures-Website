const mongoose = require("mongoose");
const { coreUri } = require("../db/connections");

const connectDB = async () => {
  try {
    // The core database: MONGODB_URI_CORE, or MONGO_URI for existing setups.
    const connection = await mongoose.connect(coreUri());

    console.log(`MongoDB connected: ${connection.connection.host}`);
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      console.error('[MongoDB] MONGODB_URI is not set in .env');
      process.exit(1);
    }

    const conn = await mongoose.connect(uri);

    console.log(`[MongoDB] Connected successfully to: ${conn.connection.host}`);
    console.log(`[MongoDB] Database: ${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error('[MongoDB] Connection failed:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;

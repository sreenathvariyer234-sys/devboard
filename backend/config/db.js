const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log('\n======================================================');
    console.log('📢 WARNING: MONGODB_URI is not defined in backend/.env');
    console.log('🔌 Running in [Zero-Config JSON File Database Mode]');
    console.log('📂 Local database: backend/devboard_db.json');
    console.log('======================================================\n');
    return false;
  }

  try {
    const conn = await mongoose.connect(uri);
    console.log('\n======================================================');
    console.log(`🚀 MongoDB Connected Successfully: ${conn.connection.host}`);
    console.log('======================================================\n');
    return true;
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    console.log('🔌 Falling back to [Zero-Config JSON File Database Mode]');
    return false;
  }
};

module.exports = connectDB;

const mongoose = require('mongoose');
const { setRuntimeMode } = require('./runtime');

const DEFAULT_MONGO_URI = 'mongodb://127.0.0.1:27017/hospital_management';

const connectDB = async () => {
  const preferredUris = [process.env.MONGO_URI, DEFAULT_MONGO_URI].filter(Boolean);
  const errors = [];

  for (const mongoUri of preferredUris) {
    try {
      if (mongoUri === DEFAULT_MONGO_URI && process.env.MONGO_URI) {
        console.warn(`Falling back to ${DEFAULT_MONGO_URI}`);
      } else if (!process.env.MONGO_URI) {
        console.warn(`MONGO_URI is not set, using ${DEFAULT_MONGO_URI}`);
      }

      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000
      });

      setRuntimeMode('mongo');
      console.log('MongoDB connected');
      return true;
    } catch (err) {
      errors.push(`${mongoUri}: ${err.message}`);
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  }

  setRuntimeMode('demo');
  console.warn(`MongoDB unavailable, using demo data: ${errors.join(' | ')}`);
  return false;
};

module.exports = connectDB;

// Connects to MongoDB. Called once from server.js before the server starts.
const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGODB_URI;

  // On a host like Render there is no local database, so a missing MONGODB_URI
  // can never work: say so plainly instead of timing out on 127.0.0.1.
  if (!uri && process.env.NODE_ENV === 'production' || !uri && process.env.RENDER) {
    throw new Error('MONGODB_URI is not set. Add your MongoDB Atlas connection string (mongodb+srv://...) in the Render dashboard under Environment.');
  }
  if (uri && /127\.0\.0\.1|localhost/.test(uri) && process.env.RENDER) {
    throw new Error('MONGODB_URI points to localhost, which does not exist on Render. Use your MongoDB Atlas connection string instead.');
  }

  await mongoose.connect(uri || 'mongodb://127.0.0.1:27017/cracknest', { serverSelectionTimeoutMS: 15000 });
  console.log('MongoDB connected');
}

module.exports = connectDB;

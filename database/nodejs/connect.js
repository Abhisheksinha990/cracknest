// ===========================================================
// connect.js  – Node.js / Mongoose practical
// CrackNest – CSE494 Intelligent NoSQL Databases (2026-27)
// Topic: Unit V  Mongoose ODM connection to MongoDB
// CO5: Connect a Node.js application to MongoDB using Mongoose
// Run: node database/nodejs/connect.js
// ===========================================================

const mongoose = require("mongoose");

// CO5 Mongoose: connection URI – same database as the backend
const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cracknest";

async function main() {
  // CO5: connect to MongoDB via Mongoose
  await mongoose.connect(URI, {
    serverSelectionTimeoutMS: 5000
  });
  console.log("Connected to MongoDB via Mongoose");
  console.log("Host:", mongoose.connection.host);
  console.log("Database:", mongoose.connection.name);

  // CO5: list all collection names
  const cols = await mongoose.connection.db.listCollections().toArray();
  console.log("\nCollections in cracknest:");
  cols.forEach(function(c) { console.log(" -", c.name); });

  // CO5: ping the server
  const ping = await mongoose.connection.db.admin().command({ ping: 1 });
  console.log("\nPing response:", ping);

  // CO5: close the connection cleanly
  await mongoose.disconnect();
  console.log("Disconnected from MongoDB");
}

// CO5: run and catch errors
main().catch(function(err) {
  console.error("Connection error:", err.message);
  process.exit(1);
});

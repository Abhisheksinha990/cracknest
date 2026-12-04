const fs = require('fs');
const path = require('path');

let mongoose, bcrypt;
try {
  mongoose = require('mongoose');
  bcrypt = require('bcryptjs');
} catch {
  mongoose = require(path.join(__dirname, '../backend/node_modules/mongoose'));
  bcrypt = require(path.join(__dirname, '../backend/node_modules/bcryptjs'));
}

const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cracknest';

function parseDoc(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  if (Array.isArray(doc)) return doc.map(parseDoc);
  if (doc.$oid) return new mongoose.Types.ObjectId(doc.$oid);
  if (doc.$date) return new Date(doc.$date);
  const res = {};
  for (const [k, v] of Object.entries(doc)) {
    res[k] = (k === '_id' && typeof v === 'string' && /^[0-9a-fA-F]{24}$/.test(v))
      ? new mongoose.Types.ObjectId(v)
      : parseDoc(v);
  }
  return res;
}

async function seed() {
  await mongoose.connect(URI);
  const hash = await bcrypt.hash('password123', 10); // hash
  const files = ['users', 'interviews', 'resumes', 'companies', 'activities', 'badges'];

  for (const name of files) {
    const file = path.join(__dirname, 'data', name + '.json');
    if (fs.existsSync(file)) {
      const docs = parseDoc(JSON.parse(fs.readFileSync(file, 'utf8')));
      if (name === 'users') {
        docs.forEach(u => { u.password = hash; });
      }
      await mongoose.connection.collection(name).drop().catch(() => {});
      if (docs.length) await mongoose.connection.collection(name).insertMany(docs);
    }
  }

  await mongoose.connection.collection('users').createIndex({ email: 1 }, { unique: true }).catch(() => {});
  await mongoose.disconnect();
}

seed();

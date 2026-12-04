// A log entry of something a user did (signup, login...). Auto-deleted after 30 days.
const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true },
  meta: { type: Object, default: {} },
  createdAt: { type: Date, default: Date.now, expires: 2592000 } // 30 days, via a TTL index
});

module.exports = mongoose.model('Activity', activitySchema);

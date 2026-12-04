// Cache of AI-generated company prep roadmaps, so the same company is not generated twice.
const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: { type: String, required: true },
  aliases: [String],
  roadmap: { type: mongoose.Schema.Types.Mixed },
  sources: { type: mongoose.Schema.Types.Mixed },
  // Role-specific roadmaps: [{ roleKey, role, data, sources, grounded, generatedAt }]
  roadmaps: { type: [mongoose.Schema.Types.Mixed], default: [] },
  savedAt: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now }
});

// Text index lets us look a company up by its name or any alias
companySchema.index({ name: 'text', aliases: 'text' });

module.exports = mongoose.model('Company', companySchema);

const mongoose = require('mongoose');
const { syncCounters } = require('../models');

async function initDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/erp_system';
  await mongoose.connect(uri);
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  await syncCounters();
  console.log('Connected to MongoDB.');
}

module.exports = { initDatabase };

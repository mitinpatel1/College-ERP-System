require('dotenv').config();
const path = require('path');
const mongoose = require('mongoose');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const {
  User, Employee, Attendance, Leave, Payroll, Inventory, Customer,
  Sale, Purchase, Notification, syncCounters
} = require('../models');

const tables = [
  ['users', User],
  ['employees', Employee],
  ['attendance', Attendance],
  ['leaves', Leave],
  ['payroll', Payroll],
  ['inventory', Inventory],
  ['customers', Customer],
  ['sales', Sale],
  ['purchases', Purchase],
  ['notifications', Notification]
];

async function importSqlite() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/erp_system';
  await mongoose.connect(uri);
  const sqlite = await open({
    filename: path.resolve(__dirname, '../../database.sqlite'),
    driver: sqlite3.Database
  });

  try {
    for (const [table, Model] of tables) {
      const count = await Model.countDocuments();
      if (count > 0) {
        throw new Error(`MongoDB collection "${table}" is not empty; refusing to import to avoid duplicate data.`);
      }
    }
    for (const [table, Model] of tables) {
      const records = await sqlite.all(`SELECT * FROM "${table}"`);
      if (table === 'sales' || table === 'purchases') {
        for (const record of records) {
          record.items = JSON.parse(record.items);
        }
      }
      if (records.length) {
        await Model.insertMany(records, { ordered: true });
        console.log(`Imported ${records.length} ${table} records.`);
      }
    }
    await syncCounters();
    console.log('SQLite data import completed successfully.');
  } finally {
    await sqlite.close();
    await mongoose.disconnect();
  }
}

importSqlite().catch(error => {
  console.error('SQLite import failed:', error);
  process.exitCode = 1;
});

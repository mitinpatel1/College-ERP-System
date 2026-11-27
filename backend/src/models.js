const mongoose = require('mongoose');

const { Schema } = mongoose;

function createModel(name, fields, indexes = []) {
  const schema = new Schema(
    { id: { type: Number, required: true, unique: true }, ...fields },
    {
      collection: name,
      versionKey: false,
      toJSON: {
        transform(_doc, result) {
          delete result._id;
          return result;
        }
      }
    }
  );
  indexes.forEach(index => schema.index(...index));
  return mongoose.models[name] || mongoose.model(name, schema);
}

const User = createModel('users', {
  username: { type: String, required: true },
  password: { type: String, required: true },
  email: { type: String, required: true },
  role: { type: String, enum: ['Admin', 'Manager', 'Employee'], required: true },
  employee_id: { type: Number, default: null },
  created_at: { type: Date, default: Date.now }
}, [[{ username: 1 }, { unique: true }], [{ email: 1 }, { unique: true }]]);

const Employee = createModel('employees', {
  first_name: { type: String, required: true },
  last_name: { type: String, required: true },
  email: { type: String, required: true },
  phone: String,
  department: String,
  position: String,
  hire_date: String,
  salary: Number,
  status: { type: String, default: 'Active' },
  photo_url: String
}, [[{ email: 1 }, { unique: true }]]);

const Attendance = createModel('attendance', {
  employee_id: { type: Number, required: true },
  date: { type: String, required: true },
  check_in: { type: String, required: true },
  check_out: String,
  status: { type: String, required: true },
  work_hours: Number
}, [[{ employee_id: 1, date: 1 }, { unique: true }]]);

const Leave = createModel('leaves', {
  employee_id: { type: Number, required: true },
  type: { type: String, required: true },
  start_date: { type: String, required: true },
  end_date: { type: String, required: true },
  reason: String,
  status: { type: String, default: 'Pending' },
  approved_by: { type: Number, default: null }
});

const Payroll = createModel('payroll', {
  employee_id: { type: Number, required: true },
  month: { type: Number, required: true },
  year: { type: Number, required: true },
  basic_salary: { type: Number, required: true },
  allowances: { type: Number, default: 0 },
  deductions: { type: Number, default: 0 },
  net_salary: { type: Number, required: true },
  status: { type: String, default: 'Draft' },
  payment_date: String
}, [[{ employee_id: 1, month: 1, year: 1 }, { unique: true }]]);

const Inventory = createModel('inventory', {
  name: { type: String, required: true },
  sku: { type: String, required: true },
  category: String,
  quantity: { type: Number, default: 0 },
  unit: { type: String, default: 'pcs' },
  reorder_level: { type: Number, default: 10 },
  unit_price: { type: Number, required: true },
  description: String
}, [[{ sku: 1 }, { unique: true }]]);

const Customer = createModel('customers', {
  name: { type: String, required: true },
  email: String,
  phone: String,
  company: String,
  address: String
});

const Sale = createModel('sales', {
  customer_id: { type: Number, default: null },
  invoice_number: { type: String, required: true },
  date: { type: String, required: true },
  total_amount: { type: Number, required: true },
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  status: { type: String, default: 'Unpaid' },
  items: { type: [Schema.Types.Mixed], required: true }
}, [[{ invoice_number: 1 }, { unique: true }]]);

const Purchase = createModel('purchases', {
  supplier_name: { type: String, required: true },
  order_number: { type: String, required: true },
  date: { type: String, required: true },
  total_amount: { type: Number, required: true },
  status: { type: String, default: 'Pending' },
  items: { type: [Schema.Types.Mixed], required: true },
  created_at: { type: Date, default: Date.now }
}, [[{ order_number: 1 }, { unique: true }]]);

const Notification = createModel('notifications', {
  user_id: { type: Number, default: null },
  title: { type: String, required: true },
  message: { type: String, required: true },
  read_status: { type: Number, default: 0 },
  type: { type: String, required: true },
  created_at: { type: Date, default: Date.now }
});

const Counter = mongoose.models.Counter || mongoose.model(
  'Counter',
  new Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false })
);

async function nextId(collection) {
  const counter = await Counter.findOneAndUpdate(
    { _id: collection },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return counter.seq;
}

async function createRecord(Model, values) {
  const id = values.id === undefined ? await nextId(Model.collection.collectionName) : values.id;
  return Model.create({ ...values, id });
}

async function syncCounters() {
  for (const Model of [User, Employee, Attendance, Leave, Payroll, Inventory, Customer, Sale, Purchase, Notification]) {
    const highestId = await Model.findOne().sort({ id: -1 }).select({ id: 1 }).lean();
    if (highestId) {
      await Counter.updateOne(
        { _id: Model.collection.collectionName },
        { $max: { seq: highestId.id } },
        { upsert: true }
      );
    }
  }
}

function plain(document) {
  if (!document) return null;
  const result = document.toObject ? document.toObject() : { ...document };
  delete result._id;
  delete result.__v;
  return result;
}

async function notifyUsers(roles, title, message, type) {
  const users = await User.find({ role: { $in: roles } }).select({ id: 1 });
  if (users.length) {
    const notifications = await Promise.all(users.map(async user => ({
      id: await nextId('notifications'),
      user_id: user.id,
      title,
      message,
      type
    })));
    await Notification.insertMany(notifications);
  }
}

module.exports = {
  User,
  Employee,
  Attendance,
  Leave,
  Payroll,
  Inventory,
  Customer,
  Sale,
  Purchase,
  Notification,
  syncCounters,
  createRecord,
  plain,
  notifyUsers
};

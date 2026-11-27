const express = require('express');
const router = express.Router();
const { Customer, Sale, createRecord, plain } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  const { search } = req.query;
  try {
    const filter = search
      ? { $or: ['name', 'company', 'email'].map(field => ({ [field]: { $regex: String(search), $options: 'i' } })) }
      : {};
    const customers = await Customer.find(filter).sort({ name: 1 }).lean();
    res.json(customers.map(plain));
  } catch (err) {
    console.error('Fetch customers error:', err);
    res.status(500).json({ error: 'Server error fetching customer list.' });
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const customer = await Customer.findOne({ id: Number(req.params.id) }).lean();
    if (!customer) return res.status(404).json({ error: 'Customer not found.' });
    res.json(plain(customer));
  } catch (err) {
    console.error('Fetch customer error:', err);
    res.status(500).json({ error: 'Server error fetching customer.' });
  }
});

router.post('/', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { name, email, phone, company, address } = req.body;
  if (!name) return res.status(400).json({ error: 'Customer name is required.' });
  try {
    const customer = await createRecord(Customer, {
      name, email: email || '', phone: phone || '', company: company || '', address: address || ''
    });
    res.status(201).json(plain(customer));
  } catch (err) {
    console.error('Create customer error:', err);
    res.status(500).json({ error: 'Server error creating customer.' });
  }
});

router.put('/:id', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { name, email, phone, company, address } = req.body;
  try {
    const customer = await Customer.findOne({ id: Number(req.params.id) });
    if (!customer) return res.status(404).json({ error: 'Customer not found.' });
    Object.assign(customer, {
      name: name || customer.name,
      email: email !== undefined ? email : customer.email,
      phone: phone !== undefined ? phone : customer.phone,
      company: company !== undefined ? company : customer.company,
      address: address !== undefined ? address : customer.address
    });
    await customer.save();
    res.json(plain(customer));
  } catch (err) {
    console.error('Update customer error:', err);
    res.status(500).json({ error: 'Server error updating customer.' });
  }
});

router.delete('/:id', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const id = Number(req.params.id);
  try {
    const result = await Customer.deleteOne({ id });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'Customer not found.' });
    await Sale.updateMany({ customer_id: id }, { $set: { customer_id: null } });
    res.json({ message: 'Customer deleted successfully.' });
  } catch (err) {
    console.error('Delete customer error:', err);
    res.status(500).json({ error: 'Server error deleting customer.' });
  }
});

module.exports = router;

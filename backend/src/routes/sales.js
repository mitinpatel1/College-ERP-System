const express = require('express');
const router = express.Router();
const { Sale, Customer, Inventory, createRecord, plain, notifyUsers } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  const { customer_id, status } = req.query;
  const filter = {};
  if (customer_id) filter.customer_id = Number(customer_id);
  if (status) filter.status = status;
  try {
    const invoices = await Sale.find(filter).sort({ date: -1, id: -1 }).lean();
    const customerIds = [...new Set(invoices.map(invoice => invoice.customer_id).filter(Boolean))];
    const customers = await Customer.find({ id: { $in: customerIds } }).lean();
    const customerById = new Map(customers.map(customer => [customer.id, customer]));
    res.json(invoices.map(invoice => {
      const customer = customerById.get(invoice.customer_id);
      return {
        ...plain(invoice),
        customer_name: customer?.name ?? null,
        customer_company: customer?.company ?? null
      };
    }));
  } catch (err) {
    console.error('Fetch sales error:', err);
    res.status(500).json({ error: 'Server error fetching sales history.' });
  }
});

router.post('/', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { customer_id, items, tax, discount, status } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Invoice items are required.' });
  }
  try {
    const dateStr = new Date().toISOString().split('T')[0];
    const cleanDate = dateStr.replace(/-/g, '');
    const prefix = `INV-${cleanDate}-`;
    const lastInvoice = await Sale.findOne({ invoice_number: { $regex: `^${prefix}` } }).sort({ id: -1 });
    const serial = lastInvoice
      ? String(parseInt(lastInvoice.invoice_number.split('-')[2], 10) + 1).padStart(3, '0')
      : '001';
    const invoiceNum = `${prefix}${serial}`;

    let subtotal = 0;
    const stockChanges = [];
    for (const item of items) {
      const inventoryItem = await Inventory.findOne({ id: Number(item.id) });
      if (!inventoryItem) {
        return res.status(404).json({ error: `Product '${item.name}' (ID: ${item.id}) not found in inventory.` });
      }
      if (inventoryItem.quantity < item.qty) {
        return res.status(400).json({
          error: `Insufficient stock for '${inventoryItem.name}'. Requested: ${item.qty}, Available: ${inventoryItem.quantity}.`
        });
      }
      subtotal += item.price * item.qty;
      stockChanges.push({
        item: inventoryItem,
        newQuantity: inventoryItem.quantity - item.qty
      });
    }

    const taxVal = tax ? parseFloat(tax) : 0;
    const discountVal = discount ? parseFloat(discount) : 0;
    const invoice = await createRecord(Sale, {
      customer_id: customer_id ? Number(customer_id) : null,
      invoice_number: invoiceNum,
      date: dateStr,
      total_amount: Math.round((subtotal + taxVal - discountVal) * 100) / 100,
      tax: taxVal,
      discount: discountVal,
      status: status || 'Unpaid',
      items
    });

    for (const change of stockChanges) {
      change.item.quantity = change.newQuantity;
      await change.item.save();
      if (change.newQuantity < change.item.reorder_level) {
        await notifyUsers(['Admin', 'Manager'], 'Low Stock Alert',
          `Stock for ${change.item.name} has dropped to ${change.newQuantity} following invoice ${invoiceNum}.`,
          'low_stock');
      }
    }
    res.status(201).json(plain(invoice));
  } catch (err) {
    console.error('Create sales invoice error:', err);
    res.status(500).json({ error: 'Server error generating sales invoice.' });
  }
});

router.put('/:id/status', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { status } = req.body;
  if (!['Paid', 'Unpaid', 'Overdue'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Must be Paid, Unpaid, or Overdue.' });
  }
  try {
    const invoice = await Sale.findOne({ id: Number(req.params.id) });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found.' });
    invoice.status = status;
    await invoice.save();
    res.json({ message: `Invoice status updated to ${status}.` });
  } catch (err) {
    console.error('Update sales status error:', err);
    res.status(500).json({ error: 'Server error updating invoice status.' });
  }
});

router.delete('/:id', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  try {
    const result = await Sale.deleteOne({ id: Number(req.params.id) });
    if (!result.deletedCount) return res.status(404).json({ error: 'Invoice not found.' });
    res.json({ message: 'Invoice deleted successfully.' });
  } catch (err) {
    console.error('Delete sales invoice error:', err);
    res.status(500).json({ error: 'Server error deleting invoice.' });
  }
});

module.exports = router;

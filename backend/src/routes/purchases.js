const express = require('express');
const router = express.Router();
const { Purchase, Inventory, createRecord, plain } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const orders = await Purchase.find(filter).sort({ date: -1, id: -1 }).lean();
    res.json(orders.map(plain));
  } catch (err) {
    console.error('Fetch purchases error:', err);
    res.status(500).json({ error: 'Server error fetching purchase orders.' });
  }
});

router.post('/', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { supplier_name, items, status } = req.body;
  if (!supplier_name || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Supplier name and items are required.' });
  }
  try {
    const dateStr = new Date().toISOString().split('T')[0];
    const prefix = `PO-${dateStr.replace(/-/g, '')}-`;
    const lastOrder = await Purchase.findOne({ order_number: { $regex: `^${prefix}` } }).sort({ id: -1 });
    const serial = lastOrder
      ? String(parseInt(lastOrder.order_number.split('-')[2], 10) + 1).padStart(3, '0')
      : '001';
    const orderNumber = `${prefix}${serial}`;
    const totalAmount = Math.round(items.reduce((total, item) => total + item.price * item.qty, 0) * 100) / 100;
    const orderStatus = status || 'Pending';
    const order = await createRecord(Purchase, {
      supplier_name,
      order_number: orderNumber,
      date: dateStr,
      total_amount: totalAmount,
      status: orderStatus,
      items
    });
    if (orderStatus === 'Received') await addItemsToInventory(items, orderNumber);
    res.status(201).json(plain(order));
  } catch (err) {
    console.error('Create purchase order error:', err);
    res.status(500).json({ error: 'Server error generating purchase order.' });
  }
});

router.put('/:id/status', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { status } = req.body;
  if (!['Pending', 'Received', 'Cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Must be Pending, Received, or Cancelled.' });
  }
  try {
    const order = await Purchase.findOne({ id: Number(req.params.id) });
    if (!order) return res.status(404).json({ error: 'Purchase order not found.' });
    if (order.status === status) return res.json({ message: `Status is already ${status}.` });
    if (order.status === 'Received') {
      return res.status(400).json({ error: 'Cannot change status of an already received order.' });
    }
    if (status === 'Received') await addItemsToInventory(order.items, order.order_number);
    order.status = status;
    await order.save();
    res.json({ message: `Purchase order status updated to ${status}.` });
  } catch (err) {
    console.error('Update purchase status error:', err);
    res.status(500).json({ error: 'Server error updating purchase status.' });
  }
});

router.delete('/:id', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  try {
    const order = await Purchase.findOne({ id: Number(req.params.id) });
    if (!order) return res.status(404).json({ error: 'Purchase order not found.' });
    if (order.status === 'Received') {
      return res.status(400).json({ error: 'Cannot delete a received purchase order.' });
    }
    await order.deleteOne();
    res.json({ message: 'Purchase order deleted successfully.' });
  } catch (err) {
    console.error('Delete purchase order error:', err);
    res.status(500).json({ error: 'Server error deleting purchase order.' });
  }
});

async function addItemsToInventory(items, orderNumber) {
  for (const item of items) {
    const inventoryItem = await Inventory.findOne({ sku: item.sku });
    if (inventoryItem) {
      inventoryItem.quantity += item.qty;
      await inventoryItem.save();
    } else {
      await createRecord(Inventory, {
        name: item.name,
        sku: item.sku,
        category: item.category || 'Uncategorized',
        quantity: item.qty,
        unit: 'pcs',
        reorder_level: 10,
        unit_price: item.price * 1.3,
        description: `Imported from supplier via PO ${orderNumber}`
      });
    }
  }
}

module.exports = router;

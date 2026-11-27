const express = require('express');
const router = express.Router();
const { Inventory, createRecord, plain, notifyUsers } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  const { category, search } = req.query;
  const filter = {};
  if (category) filter.category = category;
  if (search) {
    const expression = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = ['name', 'sku', 'description'].map(field => ({
      [field]: { $regex: expression, $options: 'i' }
    }));
  }
  try {
    const items = await Inventory.find(filter).sort({ name: 1 }).lean();
    res.json(items.map(plain));
  } catch (err) {
    console.error('Fetch inventory error:', err);
    res.status(500).json({ error: 'Server error fetching inventory items.' });
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const item = await Inventory.findOne({ id: Number(req.params.id) }).lean();
    if (!item) return res.status(404).json({ error: 'Inventory item not found.' });
    res.json(plain(item));
  } catch (err) {
    console.error('Fetch inventory item error:', err);
    res.status(500).json({ error: 'Server error fetching inventory item.' });
  }
});

router.post('/', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { name, sku, category, quantity, unit, reorder_level, unit_price, description } = req.body;
  if (!name || !sku || unit_price === undefined) {
    return res.status(400).json({ error: 'Name, SKU, and unit price are required.' });
  }
  try {
    if (await Inventory.exists({ sku })) return res.status(400).json({ error: 'SKU code already exists.' });
    const qty = quantity !== undefined ? parseInt(quantity, 10) : 0;
    const reorder = reorder_level !== undefined ? parseInt(reorder_level, 10) : 10;
    const item = await createRecord(Inventory, {
      name, sku, category: category || 'Uncategorized', quantity: qty,
      unit: unit || 'pcs', reorder_level: reorder, unit_price: parseFloat(unit_price),
      description: description || ''
    });
    if (qty < reorder) {
      await notifyUsers(['Admin', 'Manager'], 'Low Stock Alert',
        `Item ${name} is initialized with low stock (${qty} / Limit: ${reorder}).`, 'low_stock');
    }
    res.status(201).json(plain(item));
  } catch (err) {
    console.error('Create inventory error:', err);
    res.status(500).json({ error: 'Server error creating inventory item.' });
  }
});

router.put('/:id', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const id = Number(req.params.id);
  const { name, sku, category, quantity, unit, reorder_level, unit_price, description } = req.body;
  try {
    const item = await Inventory.findOne({ id });
    if (!item) return res.status(404).json({ error: 'Inventory item not found.' });
    if (sku && sku !== item.sku && await Inventory.exists({ sku, id: { $ne: id } })) {
      return res.status(400).json({ error: 'SKU code already exists.' });
    }
    const currentQuantity = item.quantity;
    const currentReorderLevel = item.reorder_level;
    if (quantity !== undefined) item.quantity = parseInt(quantity, 10);
    if (reorder_level !== undefined) item.reorder_level = parseInt(reorder_level, 10);
    item.name = name || item.name;
    item.sku = sku || item.sku;
    item.category = category || item.category;
    item.unit = unit || item.unit;
    if (unit_price !== undefined) item.unit_price = parseFloat(unit_price);
    if (description !== undefined) item.description = description;
    await item.save();

    if (item.quantity < item.reorder_level &&
        (currentQuantity >= currentReorderLevel || item.quantity < currentQuantity)) {
      await notifyUsers(['Admin', 'Manager'], 'Low Stock Alert',
        `Stock for ${item.name} has dropped to ${item.quantity} (${item.unit}) (Limit: ${item.reorder_level}).`,
        'low_stock');
    }
    res.json(plain(item));
  } catch (err) {
    console.error('Update inventory error:', err);
    res.status(500).json({ error: 'Server error updating inventory item.' });
  }
});

router.delete('/:id', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  try {
    const result = await Inventory.deleteOne({ id: Number(req.params.id) });
    if (!result.deletedCount) return res.status(404).json({ error: 'Inventory item not found.' });
    res.json({ message: 'Inventory item deleted successfully.' });
  } catch (err) {
    console.error('Delete inventory error:', err);
    res.status(500).json({ error: 'Server error deleting inventory item.' });
  }
});

module.exports = router;

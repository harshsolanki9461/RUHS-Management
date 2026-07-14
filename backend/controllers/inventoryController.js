const InventoryItem = require('../models/InventoryItem');
const { getIO } = require('../sockets/socketHandler');
const { isDemoMode } = require('../config/runtime');
const demoStore = require('../services/demoStore');

function withStockStatus(item) {
  const obj = item.toObject ? item.toObject() : item;
  const stockStatus =
    obj.quantity === 0 ? 'out-of-stock' : obj.quantity <= obj.lowStockThreshold ? 'low-stock' : 'in-stock';
  return { ...obj, stockStatus };
}

// GET /api/inventory?department=<id>
exports.getInventory = async (req, res) => {
  try {
    if (isDemoMode()) {
      const filter = {};
      if (req.query.department) filter.department = req.query.department;
      return res.json(demoStore.listInventory(filter));
    }

    const filter = {};
    if (req.query.department) filter.department = req.query.department;
    const items = await InventoryItem.find(filter);
    res.json(items.map(withStockStatus));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/inventory
exports.createItem = async (req, res) => {
  try {
    if (isDemoMode()) {
      const item = demoStore.createItem(req.body);
      getIO().emit('inventory-update', { ...item, stockStatus: item.quantity === 0 ? 'out-of-stock' : item.quantity <= item.lowStockThreshold ? 'low-stock' : 'in-stock' });
      return res.status(201).json(item);
    }

    const item = await InventoryItem.create(req.body);
    getIO().emit('inventory-update', withStockStatus(item));
    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// PUT /api/inventory/:id  (e.g. restock or decrement quantity)
exports.updateItem = async (req, res) => {
  try {
    if (isDemoMode()) {
      const item = demoStore.updateItem(req.params.id, req.body);
      getIO().emit('inventory-update', { ...item, stockStatus: item.quantity === 0 ? 'out-of-stock' : item.quantity <= item.lowStockThreshold ? 'low-stock' : 'in-stock' });
      return res.json(item);
    }

    const item = await InventoryItem.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    getIO().emit('inventory-update', withStockStatus(item));
    res.json(item);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// DELETE /api/inventory/:id
exports.deleteItem = async (req, res) => {
  try {
    if (isDemoMode()) {
      const result = demoStore.deleteItem(req.params.id);
      getIO().emit('inventory-update', { _id: req.params.id, deleted: true });
      return res.json(result);
    }

    await InventoryItem.findByIdAndDelete(req.params.id);
    getIO().emit('inventory-update', { _id: req.params.id, deleted: true });
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

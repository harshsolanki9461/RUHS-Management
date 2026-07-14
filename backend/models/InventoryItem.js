const mongoose = require('mongoose');

const inventoryItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    category: { type: String, default: 'general' }, // medicine, supply, equipment
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    quantity: { type: Number, required: true, default: 0 },
    unit: { type: String, default: 'units' },
    lowStockThreshold: { type: Number, default: 10 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('InventoryItem', inventoryItemSchema);

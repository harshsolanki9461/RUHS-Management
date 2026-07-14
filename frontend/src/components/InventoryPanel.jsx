import React, { useState, useEffect } from 'react';
import api from '../api.js';
import socket from '../socket.js';

// Solves "is the medicine actually in stock" -- staff add/restock items,
// low/out-of-stock items are flagged so it's visible at a glance.
export default function InventoryPanel({ departmentId }) {
  const [items, setItems] = useState([]);
  const [newItem, setNewItem] = useState({
    name: '',
    category: 'medicine',
    quantity: 0,
    lowStockThreshold: 10,
    unit: 'units'
  });

  const loadItems = async () => {
    const res = await api.get('/inventory', { params: { department: departmentId } });
    setItems(res.data);
  };

  useEffect(() => {
    loadItems();
    socket.on('inventory-update', loadItems);
    return () => socket.off('inventory-update', loadItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departmentId]);

  const addItem = async (e) => {
    e.preventDefault();
    await api.post('/inventory', { ...newItem, department: departmentId });
    setNewItem({ name: '', category: 'medicine', quantity: 0, lowStockThreshold: 10, unit: 'units' });
  };

  const adjustQuantity = async (item, delta) => {
    const quantity = Math.max(0, item.quantity + delta);
    await api.put(`/inventory/${item._id}`, { quantity });
  };

  return (
    <div className="inventory-panel">
      <h3>Stock</h3>
      <ul className="inventory-list">
        {items.map((item) => (
          <li key={item._id} className={`inventory-item inventory-${item.stockStatus}`}>
            <span className="inventory-name">{item.name}</span>
            <span className="inventory-qty">
              {item.quantity} {item.unit}
            </span>
            <span className="inventory-status">{item.stockStatus.replace('-', ' ')}</span>
            <div className="inventory-actions">
              <button onClick={() => adjustQuantity(item, -1)}>−</button>
              <button onClick={() => adjustQuantity(item, 1)}>+</button>
            </div>
          </li>
        ))}
        {items.length === 0 && <li className="muted">No items yet for this department</li>}
      </ul>

      <form className="inventory-form" onSubmit={addItem}>
        <h3>Add item</h3>
        <input
          type="text"
          placeholder="Item name"
          value={newItem.name}
          onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
          required
        />
        <input
          type="number"
          placeholder="Quantity"
          value={newItem.quantity}
          onChange={(e) => setNewItem({ ...newItem, quantity: Number(e.target.value) })}
          required
        />
        <input
          type="text"
          placeholder="Unit (e.g. strips, bags)"
          value={newItem.unit}
          onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
        />
        <button type="submit">Add</button>
      </form>
    </div>
  );
}

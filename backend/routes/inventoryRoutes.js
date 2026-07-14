const express = require('express');
const router = express.Router();
const { getInventory, createItem, updateItem, deleteItem } = require('../controllers/inventoryController');

router.get('/', getInventory);
router.post('/', createItem);
router.put('/:id', updateItem);
router.delete('/:id', deleteItem);

module.exports = router;

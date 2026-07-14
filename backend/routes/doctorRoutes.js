const express = require('express');
const router = express.Router();
const { getDoctors, createDoctor, updateStatus } = require('../controllers/doctorController');

router.get('/', getDoctors);
router.post('/', createDoctor);
router.put('/:id/status', updateStatus);

module.exports = router;

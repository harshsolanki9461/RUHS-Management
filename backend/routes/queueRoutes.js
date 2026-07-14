const express = require('express');
const router = express.Router();
const {
  issueToken,
  getQueueStatus,
  callNext,
  declareEmergency,
  resolveEmergency
} = require('../controllers/queueController');

router.post('/token', issueToken);
router.get('/:departmentId', getQueueStatus);
router.post('/call-next', callNext);
router.post('/emergency', declareEmergency);
router.post('/emergency/:tokenId/resolve', resolveEmergency);

module.exports = router;

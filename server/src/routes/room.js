const express = require('express');
const router = express.Router();
const { createRoom, getRoom, saveSnapshot, getSnapshots, getRoomByViewToken } = require('../controllers/room');
const { protect } = require('../middleware/auth');

router.post('/', protect, createRoom);
router.get('/view/:viewToken', getRoomByViewToken);
router.get('/:roomId', protect, getRoom);
router.post('/:roomId/snapshots', protect, saveSnapshot);
router.get('/:roomId/snapshots', protect, getSnapshots);

module.exports = router;

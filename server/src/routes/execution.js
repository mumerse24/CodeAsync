const express = require('express');
const router = express.Router();
const { executeCode } = require('../controllers/execution');
const { protect } = require('../middleware/auth');

router.post('/run', protect, executeCode);

module.exports = router;

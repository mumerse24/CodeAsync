const Room = require('../models/Room');
const Snapshot = require('../models/Snapshot');
const crypto = require('crypto');

// Generate unique short Room ID
const generateRoomId = () => {
  return crypto.randomBytes(4).toString('hex'); // e.g. "a1b2c3d4"
};

// Generate unique long View Token
const generateViewToken = () => {
  return crypto.randomBytes(16).toString('hex'); // e.g. "3f82a17b..."
};

// @desc    Create a new room
// @route   POST /api/rooms
// @access  Private
exports.createRoom = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Room name is required' });
    }

    const roomId = generateRoomId();
    const viewToken = generateViewToken();

    const room = await Room.create({
      roomId,
      viewToken,
      name,
      creator: req.user._id,
      code: '// Welcome to CodeSync! Start coding here...\n',
      language: 'javascript'
    });

    res.status(201).json({
      success: true,
      room
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get room details
// @route   GET /api/rooms/:roomId
// @access  Private
exports.getRoom = async (req, res) => {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId }).populate('creator', 'username');
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    res.json({
      success: true,
      room
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get room details by view token
// @route   GET /api/rooms/view/:viewToken
// @access  Public
exports.getRoomByViewToken = async (req, res) => {
  try {
    const room = await Room.findOne({ viewToken: req.params.viewToken }).populate('creator', 'username');
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    res.json({
      success: true,
      room: {
        roomId: room.roomId,
        viewToken: room.viewToken,
        name: room.name,
        language: room.language,
        code: room.code,
        creator: room.creator,
        createdAt: room.createdAt
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Save a manual code snapshot (version history)
// @route   POST /api/rooms/:roomId/snapshots
// @access  Private
exports.saveSnapshot = async (req, res) => {
  try {
    const { code, language, versionName } = req.body;
    const { roomId } = req.params;

    if (!code || !language) {
      return res.status(400).json({ success: false, message: 'Code and language are required' });
    }

    // Check if room exists
    const room = await Room.findOne({ roomId });
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    // Create snapshot
    const snapshot = await Snapshot.create({
      roomId,
      code,
      language,
      versionName: versionName || `Version ${new Date().toLocaleTimeString()}`,
      savedBy: req.user.username
    });

    // Update the room's latest code
    room.code = code;
    room.language = language;
    await room.save();

    res.status(201).json({
      success: true,
      snapshot
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all snapshots for a room
// @route   GET /api/rooms/:roomId/snapshots
// @access  Private
exports.getSnapshots = async (req, res) => {
  try {
    const { roomId } = req.params;

    // Check if room exists
    const room = await Room.findOne({ roomId });
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    const snapshots = await Snapshot.find({ roomId }).sort({ createdAt: -1 });

    res.json({
      success: true,
      snapshots
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

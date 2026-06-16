const mongoose = require('mongoose');

const SnapshotSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true
  },
  code: {
    type: String,
    required: true
  },
  language: {
    type: String,
    required: true
  },
  versionName: {
    type: String,
    required: true,
    default: 'Manual Snapshot'
  },
  savedBy: {
    type: String, // Storing username directly for quick displaying
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Snapshot', SnapshotSchema);

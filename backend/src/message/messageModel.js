const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  content: {
    type: String,
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  username: {
    type: String,
    required: true
  },
  channel: {
    type: String,
    default: 'general'
  },
  moderationResult: {
    isFlagged: {
      type: Boolean,
      default: false
    },
    categories: [{
      type: String,
      enum: ['toxicity', 'spam', 'harassment', 'profanity', 'nsfw', 'hate_speech']
    }],
    scores: {
      toxicity: Number,
      spam: Number,
      harassment: Number,
      profanity: Number
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low'
    }
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'deleted'],
    default: 'pending'
  },
  moderatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  moderatedAt: Date,
  moderationAction: {
    type: String,
    enum: ['approved', 'deleted', 'user_banned']
  }
}, {
  timestamps: true
});

// Indexes for performance
messageSchema.index({ userId: 1, createdAt: -1 });
messageSchema.index({ 'moderationResult.isFlagged': 1, status: 1 });
messageSchema.index({ channel: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
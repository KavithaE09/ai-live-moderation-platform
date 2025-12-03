const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  role: {
    type: String,
    enum: ['user', 'moderator', 'admin'],
    default: 'user'
  },
  isBanned: {
    type: Boolean,
    default: false
  },
  bannedAt: Date,
  bannedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  bannedReason: String,
  moderationStats: {
    totalMessages: { type: Number, default: 0 },
    flaggedMessages: { type: Number, default: 0 },
    deletedMessages: { type: Number, default: 0 },
    warnings: { type: Number, default: 0 }
  }
}, {
  timestamps: true
});

const User = mongoose.model('User', userSchema);

class UserService {
  async createUser(userData) {
    try {
      const user = new User(userData);
      await user.save();
      return user;
    } catch (error) {
      throw new Error(`Error creating user: ${error.message}`);
    }
  }

  async getUserById(userId) {
    return await User.findById(userId);
  }

  async getUserByUsername(username) {
    return await User.findOne({ username });
  }

  async banUser(userId, bannedBy, reason) {
    return await User.findByIdAndUpdate(
      userId,
      {
        isBanned: true,
        bannedAt: new Date(),
        bannedBy,
        bannedReason: reason
      },
      { new: true }
    );
  }

  async unbanUser(userId) {
    return await User.findByIdAndUpdate(
      userId,
      {
        isBanned: false,
        bannedAt: null,
        bannedBy: null,
        bannedReason: null
      },
      { new: true }
    );
  }

  async updateModerationStats(userId, stats) {
    return await User.findByIdAndUpdate(
      userId,
      { $inc: { ...stats } },
      { new: true }
    );
  }

  async getAllUsers(filters = {}) {
    return await User.find(filters).sort({ createdAt: -1 });
  }
}

module.exports = new UserService();
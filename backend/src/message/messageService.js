const Message = require('./messageModel');
const queueService = require('../queue/queueService');

class MessageService {
  async createMessage(messageData) {
    try {
      // Publish to queue for async processing
      await queueService.publishMessage(messageData);
      
      return {
        success: true,
        message: 'Message queued for moderation'
      };
    } catch (error) {
      throw new Error(`Error creating message: ${error.message}`);
    }
  }

  async getMessages(filters = {}, limit = 50) {
    try {
      const query = {};
      
      if (filters.status) query.status = filters.status;
      if (filters.isFlagged !== undefined) {
        query['moderationResult.isFlagged'] = filters.isFlagged;
      }
      if (filters.severity) {
        query['moderationResult.severity'] = filters.severity;
      }
      if (filters.channel) query.channel = filters.channel;
      if (filters.userId) query.userId = filters.userId;

      // Add filter to exclude messages with null userId
      query.userId = { $ne: null };

      return await Message.find(query)
        .populate('userId', 'username email')
        .sort({ createdAt: -1 })
        .limit(limit);
    } catch (error) {
      throw new Error(`Error fetching messages: ${error.message}`);
    }
  }

  async getFlaggedMessages(limit = 50) {
    return await this.getMessages({ isFlagged: true }, limit);
  }

  async getMessageById(messageId) {
    try {
      return await Message.findById(messageId)
        .populate('userId', 'username email')
        .populate('moderatedBy', 'username');
    } catch (error) {
      throw new Error(`Error fetching message: ${error.message}`);
    }
  }

  async approveMessage(messageId, moderatorId) {
    try {
      return await Message.findByIdAndUpdate(
        messageId,
        {
          status: 'approved',
          moderatedBy: moderatorId,
          moderatedAt: new Date(),
          moderationAction: 'approved'
        },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Error approving message: ${error.message}`);
    }
  }

  async deleteMessage(messageId, moderatorId) {
    try {
      return await Message.findByIdAndUpdate(
        messageId,
        {
          status: 'deleted',
          moderatedBy: moderatorId,
          moderatedAt: new Date(),
          moderationAction: 'deleted'
        },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Error deleting message: ${error.message}`);
    }
  }

  async getModerationStats() {
    try {
      const totalMessages = await Message.countDocuments();
      const flaggedMessages = await Message.countDocuments({
        'moderationResult.isFlagged': true
      });
      const pendingMessages = await Message.countDocuments({ status: 'pending' });
      const approvedMessages = await Message.countDocuments({ status: 'approved' });
      const deletedMessages = await Message.countDocuments({ status: 'deleted' });

      const severityCounts = await Message.aggregate([
        { $match: { 'moderationResult.isFlagged': true } },
        { $group: {
          _id: '$moderationResult.severity',
          count: { $sum: 1 }
        }}
      ]);

      const categoryCounts = await Message.aggregate([
        { $match: { 'moderationResult.isFlagged': true } },
        { $unwind: '$moderationResult.categories' },
        { $group: {
          _id: '$moderationResult.categories',
          count: { $sum: 1 }
        }}
      ]);

      return {
        total: totalMessages,
        flagged: flaggedMessages,
        pending: pendingMessages,
        approved: approvedMessages,
        deleted: deletedMessages,
        flaggedPercentage: totalMessages > 0 ? ((flaggedMessages / totalMessages) * 100).toFixed(2) : 0,
        bySeverity: severityCounts.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        byCategory: categoryCounts.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      };
    } catch (error) {
      throw new Error(`Error fetching stats: ${error.message}`);
    }
  }
}

module.exports = new MessageService();
const queueService = require('./queueService');
const moderationService = require('../moderation/moderationService');
const ruleEngine = require('../moderation/ruleEngine');
const Message = require('../message/messageModel');
const UserService = require('../user/userService');

class QueueConsumer {
  async start() {
    console.log('🚀 Starting queue consumer...');

    await queueService.consumeMessages(async (messageData) => {
      await this.processMessage(messageData);
    });
  }

  async processMessage(messageData) {
    try {
      console.log('📝 Processing message:', messageData.content?.substring(0, 50));

      // Check if user is banned
      const user = await UserService.getUserById(messageData.userId);
      if (user && user.isBanned) {
        console.log('🚫 Message from banned user, skipping');
        return;
      }

      // Run AI moderation
      const moderationResult = await moderationService.analyzeText(messageData.content);

      // Create message document
      const message = new Message({
        content: messageData.content,
        userId: messageData.userId,
        username: messageData.username,
        channel: messageData.channel || 'general',
        moderationResult,
        status: moderationResult.isFlagged ? 'pending' : 'approved'
      });

      await message.save();

      // Update user stats
      await UserService.updateModerationStats(messageData.userId, {
        'moderationStats.totalMessages': 1
      });

      // Apply automatic rules
      if (moderationResult.isFlagged) {
        await ruleEngine.applyRules(message, moderationResult);
      }

      console.log(`✅ Message processed - ID: ${message._id}, Flagged: ${moderationResult.isFlagged}`);

      // Emit to real-time subscribers (will implement with WebSockets)
      if (moderationResult.isFlagged) {
        global.io?.emit('flagged_message', {
          messageId: message._id,
          content: message.content,
          username: message.username,
          severity: moderationResult.severity,
          categories: moderationResult.categories,
          timestamp: message.createdAt
        });
      }

      return message;
    } catch (error) {
      console.error('❌ Error processing message:', error.message);
      throw error;
    }
  }
}

module.exports = new QueueConsumer();
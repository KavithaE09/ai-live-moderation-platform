const Message = require('../message/messageModel');
const UserService = require('../user/userService');

class RuleEngine {
  constructor() {
    this.rules = {
      autoDelete: {
        critical: true,
        highToxicity: true
      },
      autoWarn: {
        medium: true,
        repeatedOffenses: 3
      },
      autoBan: {
        criticalCount: 3,
        highCount: 5
      }
    };
  }

  async applyRules(message, moderationResult) {
    try {
      const { severity, categories } = moderationResult;
      const user = await UserService.getUserById(message.userId);

      if (!user) {
        console.log('⚠️ User not found for rule application');
        return;
      }

      // Rule 1: Auto-delete critical messages
      if (severity === 'critical' && this.rules.autoDelete.critical) {
        await this.deleteMessage(message._id);
        await this.incrementUserStats(user._id, 'deletedMessages');
        console.log('🗑️ Auto-deleted critical message');
      }

      // Rule 2: Auto-warn for medium severity
      if (severity === 'medium' && this.rules.autoWarn.medium) {
        await this.warnUser(user._id);
        console.log('⚠️ Warning issued to user');
      }

      // Rule 3: Check for auto-ban conditions
      const userStats = await this.getUserModerationHistory(user._id);
      
      if (userStats.criticalMessages >= this.rules.autoBan.criticalCount) {
        await this.banUser(user._id, null, 'Automatic ban: Multiple critical violations');
        console.log('🚫 User auto-banned for repeated critical violations');
      } else if (userStats.highMessages >= this.rules.autoBan.highCount) {
        await this.banUser(user._id, null, 'Automatic ban: Multiple high-severity violations');
        console.log('🚫 User auto-banned for repeated high-severity violations');
      }

      // Rule 4: Increment flagged message count
      if (moderationResult.isFlagged) {
        await this.incrementUserStats(user._id, 'flaggedMessages');
      }

    } catch (error) {
      console.error('❌ Error applying rules:', error.message);
    }
  }

  async deleteMessage(messageId) {
    return await Message.findByIdAndUpdate(
      messageId,
      { status: 'deleted', moderatedAt: new Date() },
      { new: true }
    );
  }

  async warnUser(userId) {
    return await UserService.updateModerationStats(userId, {
      'moderationStats.warnings': 1
    });
  }

  async banUser(userId, bannedBy, reason) {
    return await UserService.banUser(userId, bannedBy, reason);
  }

  async incrementUserStats(userId, statKey) {
    const updateObj = {};
    updateObj[`moderationStats.${statKey}`] = 1;
    return await UserService.updateModerationStats(userId, updateObj);
  }

  async getUserModerationHistory(userId) {
    const messages = await Message.find({
      userId,
      'moderationResult.isFlagged': true
    });

    const stats = {
      totalFlagged: messages.length,
      criticalMessages: messages.filter(m => m.moderationResult.severity === 'critical').length,
      highMessages: messages.filter(m => m.moderationResult.severity === 'high').length,
      mediumMessages: messages.filter(m => m.moderationResult.severity === 'medium').length
    };

    return stats;
  }

  async getActiveRules() {
    return this.rules;
  }

  async updateRules(newRules) {
    this.rules = { ...this.rules, ...newRules };
    console.log('✅ Rules updated:', this.rules);
    return this.rules;
  }
}

module.exports = new RuleEngine();
const messageService = require('./messageService');
const { PubSub } = require('graphql-subscriptions');

const pubsub = new PubSub();

const MESSAGE_FLAGGED = 'MESSAGE_FLAGGED';
const MESSAGE_MODERATED = 'MESSAGE_MODERATED';

const messageResolvers = {
  Query: {
    messages: async (_, { status, isFlagged, severity, channel, limit }) => {
      const filters = {};
      if (status) filters.status = status;
      if (isFlagged !== undefined) filters.isFlagged = isFlagged;
      if (severity) filters.severity = severity;
      if (channel) filters.channel = channel;
      
      return await messageService.getMessages(filters, limit || 50);
    },

    message: async (_, { id }) => {
      return await messageService.getMessageById(id);
    },

    flaggedMessages: async (_, { limit }) => {
      return await messageService.getFlaggedMessages(limit || 50);
    },

    messageStats: async () => {
      return await messageService.getModerationStats();
    }
  },

  Mutation: {
    sendMessage: async (_, { content, userId, username, channel }) => {
      return await messageService.createMessage({
        content,
        userId,
        username,
        channel: channel || 'general'
      });
    },

    approveMessage: async (_, { messageId, moderatorId }) => {
      const message = await messageService.approveMessage(messageId, moderatorId);
      
      // Publish to subscribers
      pubsub.publish(MESSAGE_MODERATED, {
        messageModerated: message
      });

      return message;
    },

    deleteMessage: async (_, { messageId, moderatorId }) => {
      const message = await messageService.deleteMessage(messageId, moderatorId);
      
      // Publish to subscribers
      pubsub.publish(MESSAGE_MODERATED, {
        messageModerated: message
      });

      return message;
    }
  },

  Subscription: {
    messageFlagged: {
      subscribe: () => pubsub.asyncIterator([MESSAGE_FLAGGED])
    },
    
    messageModerated: {
      subscribe: () => pubsub.asyncIterator([MESSAGE_MODERATED])
    }
  }
};

module.exports = { messageResolvers, pubsub, MESSAGE_FLAGGED };
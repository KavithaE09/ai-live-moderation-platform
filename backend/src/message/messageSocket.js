const { Server } = require('socket.io');
const messageService = require('./messageService');
const queueService = require('../queue/queueService');

class MessageSocket {
  initialize(server) {
    this.io = new Server(server, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      }
    });

    // Make io globally available
    global.io = this.io;

    this.io.on('connection', (socket) => {
      console.log('✅ Client connected:', socket.id);

      // Join moderation room for moderators
      socket.on('join_moderation', () => {
        socket.join('moderators');
        console.log('👮 Moderator joined:', socket.id);
      });

      // Handle new message submission
      socket.on('send_message', async (data) => {
        try {
          console.log('📤 New message via WebSocket:', data.content?.substring(0, 50));
          
          // Publish to queue for processing
          await queueService.publishMessage({
            content: data.content,
            userId: data.userId,
            username: data.username,
            channel: data.channel || 'general'
          });

          // Acknowledge receipt
          socket.emit('message_queued', {
            success: true,
            message: 'Message queued for moderation'
          });

        } catch (error) {
          console.error('❌ Error handling message:', error.message);
          socket.emit('message_error', {
            success: false,
            error: error.message
          });
        }
      });

      // Request flagged messages
      socket.on('get_flagged_messages', async () => {
        try {
          const messages = await messageService.getFlaggedMessages(50);
          socket.emit('flagged_messages_list', messages);
        } catch (error) {
          console.error('❌ Error fetching flagged messages:', error.message);
        }
      });

      // Request stats
      socket.on('get_stats', async () => {
        try {
          const stats = await messageService.getModerationStats();
          socket.emit('moderation_stats', stats);
        } catch (error) {
          console.error('❌ Error fetching stats:', error.message);
        }
      });

      socket.on('disconnect', () => {
        console.log('❌ Client disconnected:', socket.id);
      });
    });

    console.log('✅ WebSocket server initialized');
  }

  // Helper method to emit flagged messages to moderators
  emitFlaggedMessage(message) {
    if (this.io) {
      this.io.to('moderators').emit('flagged_message', message);
    }
  }

  // Helper method to emit moderation action
  emitModerationAction(action) {
    if (this.io) {
      this.io.emit('moderation_action', action);
    }
  }
}

module.exports = new MessageSocket();
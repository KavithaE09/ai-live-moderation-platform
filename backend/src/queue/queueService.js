const amqp = require('amqplib');
const config = require('../config/config');

class QueueService {
  constructor() {
    this.connection = null;
    this.channel = null;
  }

  async connect() {
    try {
      this.connection = await amqp.connect(config.rabbitmqUrl);
      this.channel = await this.connection.createChannel();
      
      // Declare exchange and queue
      await this.channel.assertExchange(config.queue.exchange, 'topic', {
        durable: true
      });
      
      await this.channel.assertQueue(config.queue.name, {
        durable: true
      });
      
      await this.channel.bindQueue(
        config.queue.name,
        config.queue.exchange,
        config.queue.routingKey
      );

      console.log('✅ RabbitMQ Connected Successfully');

      // Handle connection errors
      this.connection.on('error', (err) => {
        console.error('❌ RabbitMQ Connection Error:', err);
      });

      this.connection.on('close', () => {
        console.log('⚠️ RabbitMQ Connection Closed');
      });

    } catch (error) {
      console.error('❌ Failed to connect to RabbitMQ:', error.message);
      throw error;
    }
  }

  async publishMessage(message) {
    try {
      if (!this.channel) {
        throw new Error('RabbitMQ channel not initialized');
      }

      const messageBuffer = Buffer.from(JSON.stringify(message));
      
      this.channel.publish(
        config.queue.exchange,
        config.queue.routingKey,
        messageBuffer,
        {
          persistent: true,
          timestamp: Date.now()
        }
      );

      console.log('📤 Message published to queue:', message.content?.substring(0, 50));
      return true;
    } catch (error) {
      console.error('❌ Error publishing message:', error.message);
      throw error;
    }
  }

  async consumeMessages(callback) {
    try {
      if (!this.channel) {
        throw new Error('RabbitMQ channel not initialized');
      }

      await this.channel.prefetch(10); // Process 10 messages at a time

      this.channel.consume(
        config.queue.name,
        async (msg) => {
          if (msg) {
            try {
              const messageData = JSON.parse(msg.content.toString());
              console.log('📥 Processing message from queue');
              
              await callback(messageData);
              
              this.channel.ack(msg);
            } catch (error) {
              console.error('❌ Error processing message:', error.message);
              // Reject and requeue if processing fails
              this.channel.nack(msg, false, true);
            }
          }
        },
        { noAck: false }
      );

      console.log('✅ Queue consumer started');
    } catch (error) {
      console.error('❌ Error setting up consumer:', error.message);
      throw error;
    }
  }

  async close() {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
      console.log('✅ RabbitMQ connection closed');
    } catch (error) {
      console.error('❌ Error closing RabbitMQ connection:', error.message);
    }
  }
}

module.exports = new QueueService();
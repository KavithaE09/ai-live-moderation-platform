require('dotenv').config();

module.exports = {
  port: process.env.PORT || 5000,
  mongoUrl: process.env.MONGO_URL,
  rabbitmqUrl: process.env.RABBITMQ_URL || 'amqp://localhost',
  hfToken: process.env.HF_TOKEN,
  
  moderationThresholds: {
    toxicity: 0.7,
    spam: 0.6,
    harassment: 0.75,
    profanity: 0.65
  },
  
  queue: {
    name: 'moderation_queue',
    exchange: 'moderation_exchange',
    routingKey: 'message.incoming'
  }
};
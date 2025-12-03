const express = require('express');
const { ApolloServer } = require('apollo-server-express');
const http = require('http');
const cors = require('cors');
const connectDB = require('./database/db');
const queueService = require('./queue/queueService');
const queueConsumer = require('./queue/queueConsumer');
const messageSocket = require('./message/messageSocket');
const config = require('./config/config');

// GraphQL Schema and Resolvers
const typeDefs = require('./schema/schema');
const { messageResolvers } = require('./message/messageResolvers');
const userResolvers = require('./user/userResolvers');

// Merge resolvers
const resolvers = {
  Query: {
    ...messageResolvers.Query,
    ...userResolvers.Query
  },
  Mutation: {
    ...messageResolvers.Mutation,
    ...userResolvers.Mutation
  },
  Subscription: {
    ...messageResolvers.Subscription
  }
};

async function startServer() {
  try {
    // Initialize Express
    const app = express();
    app.use(cors());
    app.use(express.json());

    // Health check endpoint
    app.get('/health', (req, res) => {
      res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString() 
      });
    });

    // Connect to MongoDB
    await connectDB();

    // Connect to RabbitMQ
    await queueService.connect();

    // Start queue consumer
    await queueConsumer.start();

    // Create HTTP server
    const httpServer = http.createServer(app);

    // Initialize WebSocket
    messageSocket.initialize(httpServer);

    // Initialize Apollo Server
    const apolloServer = new ApolloServer({
      typeDefs,
      resolvers,
      context: ({ req }) => ({ req }),
      formatError: (error) => {
        console.error('GraphQL Error:', error);
        return error;
      }
    });

    await apolloServer.start();
    apolloServer.applyMiddleware({ app, path: '/graphql' });

    // Start server
    const PORT = config.port;
    httpServer.listen(PORT, () => {
      console.log('');
      console.log('='.repeat(60));
      console.log('🚀 AI-Powered Live Content Moderation Platform');
      console.log('='.repeat(60));
      console.log(`✅ Server running on: http://localhost:${PORT}`);
      console.log(`✅ GraphQL endpoint: http://localhost:${PORT}/graphql`);
      console.log(`✅ WebSocket ready on: ws://localhost:${PORT}`);
      console.log('='.repeat(60));
      console.log('');
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\n🛑 Shutting down gracefully...');
      await queueService.close();
      process.exit(0);
    });

  } catch (error) {
    console.error('❌ Server startup failed:', error);
    process.exit(1);
  }
}

startServer();
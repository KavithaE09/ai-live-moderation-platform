const { gql } = require('apollo-server-express');

const typeDefs = gql`
  type User {
    id: ID!
    username: String!
    email: String!
    role: String!
    isBanned: Boolean!
    bannedAt: String
    bannedReason: String
    moderationStats: ModerationStats!
    createdAt: String!
  }

  type ModerationStats {
    totalMessages: Int!
    flaggedMessages: Int!
    deletedMessages: Int!
    warnings: Int!
  }

  type ModerationResult {
    isFlagged: Boolean!
    categories: [String!]!
    scores: Scores!
    severity: String!
  }

  type Scores {
    toxicity: Float
    spam: Float
    harassment: Float
    profanity: Float
  }

  type Message {
    id: ID!
    content: String!
    userId: User
    username: String!
    channel: String!
    moderationResult: ModerationResult!
    status: String!
    moderatedBy: User
    moderatedAt: String
    moderationAction: String
    createdAt: String!
    updatedAt: String!
  }

  type MessageStats {
    total: Int!
    flagged: Int!
    pending: Int!
    approved: Int!
    deleted: Int!
    flaggedPercentage: Float!
    bySeverity: SeverityStats!
    byCategory: CategoryStats!
  }

  type SeverityStats {
    low: Int
    medium: Int
    high: Int
    critical: Int
  }

  type CategoryStats {
    toxicity: Int
    spam: Int
    harassment: Int
    profanity: Int
    hate_speech: Int
    nsfw: Int
  }

  type MessageResponse {
    success: Boolean!
    message: String!
  }

  type Query {
    # Message queries
    messages(
      status: String
      isFlagged: Boolean
      severity: String
      channel: String
      limit: Int
    ): [Message!]!
    
    message(id: ID!): Message
    flaggedMessages(limit: Int): [Message!]!
    messageStats: MessageStats!

    # User queries
    users(isBanned: Boolean): [User!]!
    user(id: ID!): User
    userByUsername(username: String!): User
  }

  type Mutation {
    # Message mutations
    sendMessage(
      content: String!
      userId: ID!
      username: String!
      channel: String
    ): MessageResponse!

    approveMessage(messageId: ID!, moderatorId: ID!): Message!
    deleteMessage(messageId: ID!, moderatorId: ID!): Message!

    # User mutations
    createUser(
      username: String!
      email: String!
      role: String
    ): User!

    banUser(
      userId: ID!
      moderatorId: ID!
      reason: String!
    ): User!

    unbanUser(userId: ID!): User!
  }

  type Subscription {
    messageFlagged: Message!
    messageModerated: Message!
  }
`;

module.exports = typeDefs;
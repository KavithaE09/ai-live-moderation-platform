const userService = require('./userService');

const userResolvers = {
  Query: {
    users: async (_, { isBanned }) => {
      const filters = {};
      if (isBanned !== undefined) filters.isBanned = isBanned;
      return await userService.getAllUsers(filters);
    },

    user: async (_, { id }) => {
      return await userService.getUserById(id);
    },

    userByUsername: async (_, { username }) => {
      return await userService.getUserByUsername(username);
    }
  },

  Mutation: {
    createUser: async (_, { username, email, role }) => {
      return await userService.createUser({
        username,
        email,
        role: role || 'user'
      });
    },

    banUser: async (_, { userId, moderatorId, reason }) => {
      return await userService.banUser(userId, moderatorId, reason);
    },

    unbanUser: async (_, { userId }) => {
      return await userService.unbanUser(userId);
    }
  }
};

module.exports = userResolvers;
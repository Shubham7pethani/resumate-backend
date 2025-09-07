import { UserService } from '../services/userService';
import User from '../models/User';
import { clerkClient } from '@clerk/express';

// Mock dependencies
jest.mock('../models/User');
jest.mock('@clerk/express');

const mockUser = User as jest.Mocked<typeof User>;
const mockClerkClient = clerkClient as jest.Mocked<typeof clerkClient>;

describe('UserService', () => {
  let userService: UserService;

  beforeEach(() => {
    userService = new UserService();
    jest.clearAllMocks();
  });

  describe('createOrUpdateUser', () => {
    const mockClerkUser = {
      id: 'clerk_123',
      emailAddresses: [{ emailAddress: 'test@example.com' }],
      firstName: 'John',
      lastName: 'Doe'
    };

    beforeEach(() => {
      (mockClerkClient.users.getUser as jest.Mock).mockResolvedValue(mockClerkUser);
    });

    it('should create a new user when user does not exist', async () => {
      const mockDbUser = {
        clerkId: 'clerk_123',
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        githubConnected: false,
        linkedinConnected: false,
        save: jest.fn().mockResolvedValue(true)
      };

      mockUser.findOne.mockResolvedValue(null);
      mockUser.prototype.save = jest.fn().mockResolvedValue(mockDbUser);
      (mockUser as any).mockImplementation(() => mockDbUser);

      const result = await userService.createOrUpdateUser('clerk_123');

      expect(mockClerkClient.users.getUser).toHaveBeenCalledWith('clerk_123');
      expect(mockUser.findOne).toHaveBeenCalledWith({ clerkId: 'clerk_123' });
      expect(result).toEqual(mockDbUser);
    });

    it('should update existing user', async () => {
      const existingUser = {
        clerkId: 'clerk_123',
        email: 'old@example.com',
        firstName: 'Jane',
        lastName: 'Smith'
      };

      const updatedUser = {
        clerkId: 'clerk_123',
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe'
      };

      mockUser.findOne.mockResolvedValue(existingUser);
      mockUser.findOneAndUpdate.mockResolvedValue(updatedUser);

      const result = await userService.createOrUpdateUser('clerk_123');

      expect(mockUser.findOneAndUpdate).toHaveBeenCalledWith(
        { clerkId: 'clerk_123' },
        {
          clerkId: 'clerk_123',
          email: 'test@example.com',
          firstName: 'John',
          lastName: 'Doe'
        },
        { new: true, runValidators: true }
      );
      expect(result).toEqual(updatedUser);
    });

    it('should handle errors gracefully', async () => {
      (mockClerkClient.users.getUser as jest.Mock).mockRejectedValue(new Error('Clerk error'));

      await expect(userService.createOrUpdateUser('clerk_123')).rejects.toThrow('Failed to create or update user');
    });
  });

  describe('getUserByClerkId', () => {
    it('should return user when found', async () => {
      const mockDbUser = {
        clerkId: 'clerk_123',
        email: 'test@example.com'
      };

      mockUser.findOne.mockResolvedValue(mockDbUser);

      const result = await userService.getUserByClerkId('clerk_123');

      expect(mockUser.findOne).toHaveBeenCalledWith({ clerkId: 'clerk_123' });
      expect(result).toEqual(mockDbUser);
    });

    it('should return null when user not found', async () => {
      mockUser.findOne.mockResolvedValue(null);

      const result = await userService.getUserByClerkId('clerk_123');

      expect(result).toBeNull();
    });

    it('should handle errors gracefully', async () => {
      mockUser.findOne.mockRejectedValue(new Error('Database error'));

      await expect(userService.getUserByClerkId('clerk_123')).rejects.toThrow('Failed to fetch user');
    });
  });

  describe('updateGitHubConnection', () => {
    it('should update GitHub connection status', async () => {
      const updatedUser = {
        clerkId: 'clerk_123',
        githubConnected: true,
        githubUsername: 'johndoe',
        githubToken: 'token_123'
      };

      mockUser.findOneAndUpdate.mockResolvedValue(updatedUser);

      const result = await userService.updateGitHubConnection(
        'clerk_123',
        true,
        'token_123',
        'johndoe'
      );

      expect(mockUser.findOneAndUpdate).toHaveBeenCalledWith(
        { clerkId: 'clerk_123' },
        {
          githubConnected: true,
          githubUsername: 'johndoe',
          githubToken: 'token_123'
        },
        { new: true, runValidators: true }
      );
      expect(result).toEqual(updatedUser);
    });
  });

  describe('getConnectionStatus', () => {
    it('should return connection status', async () => {
      const mockUser = {
        githubConnected: true,
        linkedinConnected: false,
        githubUsername: 'johndoe',
        linkedinId: undefined
      };

      (User.findOne as jest.Mock).mockReturnValue({
        select: jest.fn().mockResolvedValue(mockUser)
      });

      const result = await userService.getConnectionStatus('clerk_123');

      expect(result).toEqual({
        githubConnected: true,
        linkedinConnected: false,
        githubUsername: 'johndoe',
        linkedinId: undefined
      });
    });
  });
});
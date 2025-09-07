import User, { IUser } from '../models/User';
import { clerkClient } from '@clerk/express';

export class UserService {
  
  /**
   * Create or update user from Clerk data
   */
  async createOrUpdateUser(clerkId: string): Promise<IUser> {
    try {
      // Get user data from Clerk
      const clerkUser = await clerkClient.users.getUser(clerkId);
      
      const userData = {
        clerkId,
        email: clerkUser.emailAddresses[0]?.emailAddress || '',
        firstName: clerkUser.firstName || undefined,
        lastName: clerkUser.lastName || undefined,
      };

      // Find existing user or create new one
      let user = await User.findOne({ clerkId });
      
      if (user) {
        // Update existing user
        user = await User.findOneAndUpdate(
          { clerkId },
          userData,
          { new: true, runValidators: true }
        );
      } else {
        // Create new user
        user = new User(userData);
        await user.save();
      }

      return user!;
    } catch (error) {
      console.error('Error creating/updating user:', error);
      throw new Error('Failed to create or update user');
    }
  }

  /**
   * Get user by Clerk ID
   */
  async getUserByClerkId(clerkId: string): Promise<IUser | null> {
    try {
      return await User.findOne({ clerkId });
    } catch (error) {
      console.error('Error fetching user by Clerk ID:', error);
      throw new Error('Failed to fetch user');
    }
  }

  /**
   * Get user by MongoDB ID
   */
  async getUserById(userId: string): Promise<IUser | null> {
    try {
      return await User.findById(userId);
    } catch (error) {
      console.error('Error fetching user by ID:', error);
      throw new Error('Failed to fetch user');
    }
  }

  /**
   * Update user's GitHub connection status
   */
  async updateGitHubConnection(
    clerkId: string, 
    connected: boolean, 
    token?: string, 
    username?: string
  ): Promise<IUser | null> {
    try {
      const updateData: any = {
        githubConnected: connected,
        githubUsername: username
      };

      if (token) {
        updateData.githubToken = token;
      }

      return await User.findOneAndUpdate(
        { clerkId },
        updateData,
        { new: true, runValidators: true }
      );
    } catch (error) {
      console.error('Error updating GitHub connection:', error);
      throw new Error('Failed to update GitHub connection');
    }
  }

  /**
   * Update user's LinkedIn connection status
   */
  async updateLinkedInConnection(
    clerkId: string, 
    connected: boolean, 
    token?: string, 
    linkedinId?: string
  ): Promise<IUser | null> {
    try {
      const updateData: any = {
        linkedinConnected: connected,
        linkedinId
      };

      if (token) {
        updateData.linkedinToken = token;
      }

      return await User.findOneAndUpdate(
        { clerkId },
        updateData,
        { new: true, runValidators: true }
      );
    } catch (error) {
      console.error('Error updating LinkedIn connection:', error);
      throw new Error('Failed to update LinkedIn connection');
    }
  }

  /**
   * Get user's connection status
   */
  async getConnectionStatus(clerkId: string): Promise<{
    githubConnected: boolean;
    linkedinConnected: boolean;
    githubUsername?: string;
    linkedinId?: string;
  } | null> {
    try {
      const user = await User.findOne({ clerkId }).select(
        'githubConnected linkedinConnected githubUsername linkedinId'
      );

      if (!user) {
        return null;
      }

      return {
        githubConnected: user.githubConnected,
        linkedinConnected: user.linkedinConnected,
        githubUsername: user.githubUsername,
        linkedinId: user.linkedinId
      };
    } catch (error) {
      console.error('Error fetching connection status:', error);
      throw new Error('Failed to fetch connection status');
    }
  }

  /**
   * Get user with tokens (for internal use only)
   */
  async getUserWithTokens(clerkId: string): Promise<IUser | null> {
    try {
      return await User.findOne({ clerkId }).select('+githubToken +linkedinToken');
    } catch (error) {
      console.error('Error fetching user with tokens:', error);
      throw new Error('Failed to fetch user with tokens');
    }
  }

  /**
   * Delete user account
   */
  async deleteUser(clerkId: string): Promise<boolean> {
    try {
      const result = await User.deleteOne({ clerkId });
      return result.deletedCount > 0;
    } catch (error) {
      console.error('Error deleting user:', error);
      throw new Error('Failed to delete user');
    }
  }

  /**
   * Get user statistics
   */
  async getUserStats(): Promise<{
    totalUsers: number;
    githubConnected: number;
    linkedinConnected: number;
    bothConnected: number;
  }> {
    try {
      const totalUsers = await User.countDocuments();
      const githubConnected = await User.countDocuments({ githubConnected: true });
      const linkedinConnected = await User.countDocuments({ linkedinConnected: true });
      const bothConnected = await User.countDocuments({ 
        githubConnected: true, 
        linkedinConnected: true 
      });

      return {
        totalUsers,
        githubConnected,
        linkedinConnected,
        bothConnected
      };
    } catch (error) {
      console.error('Error fetching user stats:', error);
      throw new Error('Failed to fetch user statistics');
    }
  }
}

export default new UserService();
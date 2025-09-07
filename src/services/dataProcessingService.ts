import githubService from './githubService';
import linkedinService from './linkedinService';
import userService from './userService';
import ProfileData from '../models/ProfileData';

export class DataProcessingService {

  /**
   * Fetch and process GitHub data for a user
   */
  async fetchGitHubData(clerkId: string): Promise<any> {
    try {
      // Get user with tokens
      const user = await userService.getUserWithTokens(clerkId);
      
      if (!user || !user.githubConnected || !user.githubToken) {
        throw new Error('GitHub not connected for this user');
      }

      // Process GitHub data using the service
      const githubData = await githubService.processGitHubData(user.githubToken);
      
      return githubData;
    } catch (error) {
      console.error('Error fetching GitHub data:', error);
      throw new Error('Failed to fetch GitHub data');
    }
  }

  /**
   * Fetch and process LinkedIn data for a user
   */
  async fetchLinkedInData(clerkId: string): Promise<any> {
    try {
      // Get user with tokens
      const user = await userService.getUserWithTokens(clerkId);
      
      if (!user || !user.linkedinConnected || !user.linkedinToken) {
        throw new Error('LinkedIn not connected for this user');
      }

      // Process LinkedIn data using the service
      const linkedinData = await linkedinService.processLinkedInData(user.linkedinToken);
      
      return linkedinData;
    } catch (error) {
      console.error('Error fetching LinkedIn data:', error);
      throw new Error('Failed to fetch LinkedIn data');
    }
  }

  /**
   * Save or update profile data in database
   */
  async saveProfileData(clerkId: string, githubData?: any, linkedinData?: any): Promise<any> {
    try {
      const user = await userService.getUserByClerkId(clerkId);
      
      if (!user) {
        throw new Error('User not found');
      }

      // Find existing profile data or create new
      let profileData = await ProfileData.findOne({ clerkId });
      
      const updateData: any = {
        userId: user._id,
        clerkId,
        processedAt: new Date()
      };

      if (githubData) {
        updateData.github = githubData;
      }

      if (linkedinData) {
        updateData.linkedin = linkedinData;
      }

      if (profileData) {
        // Update existing profile data
        profileData = await ProfileData.findOneAndUpdate(
          { clerkId },
          { 
            ...updateData,
            // Preserve existing data if not updating
            ...(githubData ? {} : { github: profileData.github }),
            ...(linkedinData ? {} : { linkedin: profileData.linkedin })
          },
          { new: true, runValidators: true }
        );
      } else {
        // Create new profile data
        profileData = new ProfileData(updateData);
        await profileData.save();
      }

      return profileData;
    } catch (error) {
      console.error('Error saving profile data:', error);
      throw new Error('Failed to save profile data');
    }
  }

  /**
   * Get processed profile data for a user
   */
  async getProfileData(clerkId: string): Promise<any> {
    try {
      const profileData = await ProfileData.findOne({ clerkId });
      return profileData;
    } catch (error) {
      console.error('Error fetching profile data:', error);
      throw new Error('Failed to fetch profile data');
    }
  }

  /**
   * Fetch and save GitHub data for a user
   */
  async processGitHubDataForUser(clerkId: string): Promise<any> {
    try {
      // Fetch GitHub data
      const githubData = await this.fetchGitHubData(clerkId);
      
      // Save to database
      const profileData = await this.saveProfileData(clerkId, githubData);
      
      return {
        success: true,
        data: profileData,
        message: 'GitHub data processed successfully'
      };
    } catch (error) {
      console.error('Error processing GitHub data:', error);
      throw error;
    }
  }

  /**
   * Fetch and save LinkedIn data for a user
   */
  async processLinkedInDataForUser(clerkId: string): Promise<any> {
    try {
      // Fetch LinkedIn data
      const linkedinData = await this.fetchLinkedInData(clerkId);
      
      // Save to database
      const profileData = await this.saveProfileData(clerkId, undefined, linkedinData);
      
      return {
        success: true,
        data: profileData,
        message: 'LinkedIn data processed successfully'
      };
    } catch (error) {
      console.error('Error processing LinkedIn data:', error);
      throw error;
    }
  }

  /**
   * Check if user has sufficient data for resume generation
   */
  async checkDataCompleteness(clerkId: string): Promise<{
    hasGitHub: boolean;
    hasLinkedIn: boolean;
    canGenerateResume: boolean;
    missingData: string[];
  }> {
    try {
      const profileData = await this.getProfileData(clerkId);
      const user = await userService.getUserByClerkId(clerkId);
      
      const hasGitHub = !!(profileData?.github && user?.githubConnected);
      const hasLinkedIn = !!(profileData?.linkedin && user?.linkedinConnected);
      
      const missingData: string[] = [];
      
      if (!hasGitHub) {
        missingData.push('GitHub profile data');
      }
      
      if (!hasLinkedIn) {
        missingData.push('LinkedIn profile data');
      }

      return {
        hasGitHub,
        hasLinkedIn,
        canGenerateResume: hasGitHub || hasLinkedIn, // Can generate with at least one source
        missingData
      };
    } catch (error) {
      console.error('Error checking data completeness:', error);
      throw new Error('Failed to check data completeness');
    }
  }

  /**
   * Get summary statistics for user's data
   */
  async getDataSummary(clerkId: string): Promise<any> {
    try {
      const profileData = await this.getProfileData(clerkId);
      
      if (!profileData) {
        return {
          github: null,
          linkedin: null,
          lastUpdated: null
        };
      }

      const summary: any = {
        lastUpdated: profileData.processedAt
      };

      if (profileData.github) {
        summary.github = {
          username: profileData.github.username,
          repositories: profileData.github.repositories?.length || 0,
          languages: profileData.github.languages?.length || 0,
          followers: profileData.github.followers || 0,
          publicRepos: profileData.github.publicRepos || 0
        };
      }

      if (profileData.linkedin) {
        summary.linkedin = {
          headline: profileData.linkedin.headline,
          experience: profileData.linkedin.experience?.length || 0,
          education: profileData.linkedin.education?.length || 0,
          skills: profileData.linkedin.skills?.length || 0
        };
      }

      return summary;
    } catch (error) {
      console.error('Error getting data summary:', error);
      throw new Error('Failed to get data summary');
    }
  }

  /**
   * Refresh all data for a user
   */
  async refreshAllData(clerkId: string): Promise<any> {
    try {
      const user = await userService.getUserByClerkId(clerkId);
      
      if (!user) {
        throw new Error('User not found');
      }

      const results: any = {
        github: null,
        linkedin: null,
        errors: []
      };

      // Refresh GitHub data if connected
      if (user.githubConnected) {
        try {
          const githubData = await this.fetchGitHubData(clerkId);
          await this.saveProfileData(clerkId, githubData);
          results.github = 'success';
        } catch (error) {
          results.errors.push(`GitHub: ${(error as Error).message}`);
          results.github = 'error';
        }
      }

      // Refresh LinkedIn data if connected
      if (user.linkedinConnected) {
        try {
          const linkedinData = await this.fetchLinkedInData(clerkId);
          await this.saveProfileData(clerkId, undefined, linkedinData);
          results.linkedin = 'success';
        } catch (error) {
          results.errors.push(`LinkedIn: ${(error as Error).message}`);
          results.linkedin = 'error';
        }
      }

      return results;
    } catch (error) {
      console.error('Error refreshing all data:', error);
      throw new Error('Failed to refresh data');
    }
  }
}

export default new DataProcessingService();
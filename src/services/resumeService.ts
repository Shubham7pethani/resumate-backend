import Resume from '../models/Resume';
import ProfileData from '../models/ProfileData';
import userService from './userService';
import aiService from './aiService';

export class ResumeService {

  /**
   * Generate a new resume for a user
   */
  async generateResume(clerkId: string, options: {
    style?: string;
    focusArea?: string;
  } = {}): Promise<any> {
    try {
      // Get user
      const user = await userService.getUserByClerkId(clerkId);
      if (!user) {
        throw new Error('User not found');
      }

      // Get profile data
      const profileData = await ProfileData.findOne({ clerkId });
      if (!profileData) {
        throw new Error('No profile data found. Please connect your accounts and process data first.');
      }

      // Check if user has sufficient data
      if (!profileData.github && !profileData.linkedin) {
        throw new Error('No profile data available. Please connect at least one account.');
      }

      // Generate resume content using AI first to ensure required fields exist
      const resumeContent = await aiService.generateResumeContent(
        {
          github: profileData.github,
          linkedin: profileData.linkedin
        },
        options
      );

      // Create resume with generated content
      const resume = new Resume({
        userId: user._id,
        clerkId,
        content: resumeContent,
        status: 'completed',
        generatedBy: 'ai'
      });

      await resume.save();

      return {
        id: resume._id,
        content: resumeContent,
        status: 'completed',
        createdAt: resume.createdAt
      };
    } catch (error) {
      console.error('Error generating resume:', error);
      throw error;
    }
  }

  /**
   * Get user's resumes
   */
  async getUserResumes(clerkId: string): Promise<any[]> {
    try {
      const resumes = await Resume.find({ clerkId })
        .sort({ createdAt: -1 })
        .select('_id content.personalInfo.name status createdAt generatedBy');

      return resumes.map(resume => ({
        id: resume._id,
        name: resume.content?.personalInfo?.name || 'Untitled Resume',
        status: resume.status,
        createdAt: resume.createdAt,
        generatedBy: resume.generatedBy
      }));
    } catch (error) {
      console.error('Error fetching user resumes:', error);
      throw new Error('Failed to fetch resumes');
    }
  }

  /**
   * Get a specific resume by ID
   */
  async getResumeById(resumeId: string, clerkId: string): Promise<any> {
    try {
      const resume = await Resume.findOne({ _id: resumeId, clerkId });
      
      if (!resume) {
        throw new Error('Resume not found');
      }

      return {
        id: resume._id,
        content: resume.content,
        status: resume.status,
        pdfUrl: resume.pdfUrl,
        createdAt: resume.createdAt,
        updatedAt: resume.updatedAt,
        generatedBy: resume.generatedBy
      };
    } catch (error) {
      console.error('Error fetching resume:', error);
      throw new Error('Failed to fetch resume');
    }
  }

  /**
   * Update resume content
   */
  async updateResume(resumeId: string, clerkId: string, content: any): Promise<any> {
    try {
      const resume = await Resume.findOneAndUpdate(
        { _id: resumeId, clerkId },
        { 
          content,
          updatedAt: new Date()
        },
        { new: true, runValidators: true }
      );

      if (!resume) {
        throw new Error('Resume not found');
      }

      return {
        id: resume._id,
        content: resume.content,
        status: resume.status,
        updatedAt: resume.updatedAt
      };
    } catch (error) {
      console.error('Error updating resume:', error);
      throw new Error('Failed to update resume');
    }
  }

  /**
   * Delete a resume
   */
  async deleteResume(resumeId: string, clerkId: string): Promise<boolean> {
    try {
      const result = await Resume.deleteOne({ _id: resumeId, clerkId });
      return result.deletedCount > 0;
    } catch (error) {
      console.error('Error deleting resume:', error);
      throw new Error('Failed to delete resume');
    }
  }

  /**
   * Check if user can generate a resume
   */
  async canGenerateResume(clerkId: string): Promise<{
    canGenerate: boolean;
    reason?: string;
    requirements: {
      hasGitHub: boolean;
      hasLinkedIn: boolean;
      hasProfileData: boolean;
    }
  }> {
    try {
      const user = await userService.getUserByClerkId(clerkId);
      if (!user) {
        return {
          canGenerate: false,
          reason: 'User not found',
          requirements: {
            hasGitHub: false,
            hasLinkedIn: false,
            hasProfileData: false
          }
        };
      }

      const profileData = await ProfileData.findOne({ clerkId });
      
      const requirements = {
        hasGitHub: !!(user.githubConnected && profileData?.github),
        hasLinkedIn: !!(user.linkedinConnected && profileData?.linkedin),
        hasProfileData: !!profileData
      };

      const canGenerate = requirements.hasGitHub || requirements.hasLinkedIn;
      
      let reason;
      if (!canGenerate) {
        if (!requirements.hasProfileData) {
          reason = 'No profile data found. Please connect and process your accounts.';
        } else {
          reason = 'Please connect at least one account (GitHub or LinkedIn) and process the data.';
        }
      }

      return {
        canGenerate,
        reason,
        requirements
      };
    } catch (error) {
      console.error('Error checking resume generation eligibility:', error);
      return {
        canGenerate: false,
        reason: 'Error checking requirements',
        requirements: {
          hasGitHub: false,
          hasLinkedIn: false,
          hasProfileData: false
        }
      };
    }
  }

  /**
   * Get resume generation status
   */
  async getGenerationStatus(resumeId: string, clerkId: string): Promise<{
    status: string;
    progress?: number;
    message?: string;
  }> {
    try {
      const resume = await Resume.findOne({ _id: resumeId, clerkId })
        .select('status createdAt updatedAt');

      if (!resume) {
        throw new Error('Resume not found');
      }

      let progress = 0;
      let message = '';

      switch (resume.status) {
        case 'generating':
          progress = 50;
          message = 'AI is generating your resume content...';
          break;
        case 'completed':
          progress = 100;
          message = 'Resume generated successfully!';
          break;
        case 'failed':
          progress = 0;
          message = 'Resume generation failed. Please try again.';
          break;
        default:
          message = 'Unknown status';
      }

      return {
        status: resume.status,
        progress,
        message
      };
    } catch (error) {
      console.error('Error getting generation status:', error);
      throw new Error('Failed to get generation status');
    }
  }

  /**
   * Regenerate resume with new options
   */
  async regenerateResume(resumeId: string, clerkId: string, options: {
    style?: string;
    focusArea?: string;
  } = {}): Promise<any> {
    try {
      // Get existing resume
      const existingResume = await Resume.findOne({ _id: resumeId, clerkId });
      if (!existingResume) {
        throw new Error('Resume not found');
      }

      // Get profile data
      const profileData = await ProfileData.findOne({ clerkId });
      if (!profileData) {
        throw new Error('No profile data found');
      }

      // Update status to generating
      existingResume.status = 'generating';
      await existingResume.save();

      try {
        // Generate new content
        const resumeContent = await aiService.generateResumeContent(
          {
            github: profileData.github,
            linkedin: profileData.linkedin
          },
          options
        );

        // Update resume
        existingResume.content = resumeContent;
        existingResume.status = 'completed';
        existingResume.updatedAt = new Date();
        await existingResume.save();

        return {
          id: existingResume._id,
          content: resumeContent,
          status: 'completed',
          updatedAt: existingResume.updatedAt
        };
      } catch (aiError) {
        existingResume.status = 'failed';
        await existingResume.save();
        throw aiError;
      }
    } catch (error) {
      console.error('Error regenerating resume:', error);
      throw error;
    }
  }

  /**
   * Get resume statistics
   */
  async getResumeStats(): Promise<{
    totalResumes: number;
    completedResumes: number;
    failedResumes: number;
    generatingResumes: number;
  }> {
    try {
      const [total, completed, failed, generating] = await Promise.all([
        Resume.countDocuments(),
        Resume.countDocuments({ status: 'completed' }),
        Resume.countDocuments({ status: 'failed' }),
        Resume.countDocuments({ status: 'generating' })
      ]);

      return {
        totalResumes: total,
        completedResumes: completed,
        failedResumes: failed,
        generatingResumes: generating
      };
    } catch (error) {
      console.error('Error fetching resume stats:', error);
      throw new Error('Failed to fetch resume statistics');
    }
  }
}

export default new ResumeService();
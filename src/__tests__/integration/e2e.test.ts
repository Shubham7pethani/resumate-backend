import request from 'supertest';
import app from '../../index';
import User from '../../models/User';
import ProfileData from '../../models/ProfileData';
import Resume from '../../models/Resume';
import { clerkClient } from '@clerk/express';

// Mock external services
jest.mock('@clerk/express');
jest.mock('../../services/aiService');
jest.mock('../../services/githubService');
jest.mock('../../services/linkedinService');

const mockClerkClient = clerkClient as jest.Mocked<typeof clerkClient>;

describe('End-to-End Integration Tests', () => {
  const mockUser = {
    id: 'clerk_123',
    emailAddresses: [{ emailAddress: 'test@example.com' }],
    firstName: 'John',
    lastName: 'Doe',
    imageUrl: 'https://example.com/image.jpg',
    createdAt: new Date().toISOString()
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    
    // Mock authentication
    mockClerkClient.verifyToken.mockResolvedValue({ sub: 'clerk_123' } as any);
    mockClerkClient.users.getUser.mockResolvedValue(mockUser as any);
  });

  describe('Complete User Journey', () => {
    it('should complete full user workflow from signup to resume download', async () => {
      // Step 1: User authentication and profile creation
      const authResponse = await request(app)
        .get('/api/auth/user')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(authResponse.body).toHaveProperty('id', 'clerk_123');

      // Verify user was created in database
      const dbUser = await User.findOne({ clerkId: 'clerk_123' });
      expect(dbUser).toBeTruthy();
      expect(dbUser?.email).toBe('test@example.com');

      // Step 2: Check initial connection status
      const connectionsResponse = await request(app)
        .get('/api/auth/connections')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(connectionsResponse.body).toMatchObject({
        githubConnected: false,
        linkedinConnected: false
      });

      // Step 3: Simulate GitHub connection
      await User.findOneAndUpdate(
        { clerkId: 'clerk_123' },
        { 
          githubConnected: true,
          githubUsername: 'testuser',
          githubToken: 'mock-github-token'
        }
      );

      // Step 4: Process GitHub data
      const mockGitHubData = {
        username: 'testuser',
        repositories: [
          {
            name: 'awesome-project',
            description: 'An awesome project',
            language: 'JavaScript',
            stars: 100,
            forks: 20,
            url: 'https://github.com/testuser/awesome-project',
            topics: ['web', 'javascript']
          }
        ],
        languages: ['JavaScript', 'TypeScript', 'Python'],
        contributions: 500,
        bio: 'Full-stack developer',
        followers: 50,
        following: 30,
        publicRepos: 15
      };

      // Mock GitHub service
      const githubService = require('../../services/githubService').default;
      githubService.processGitHubData.mockResolvedValue(mockGitHubData);

      const processDataResponse = await request(app)
        .post('/api/data/github/process')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(processDataResponse.body).toHaveProperty('success', true);

      // Verify profile data was created
      const profileData = await ProfileData.findOne({ clerkId: 'clerk_123' });
      expect(profileData).toBeTruthy();
      expect(profileData?.github?.username).toBe('testuser');

      // Step 5: Check eligibility for resume generation
      const eligibilityResponse = await request(app)
        .get('/api/resume/check/eligibility')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(eligibilityResponse.body).toMatchObject({
        canGenerate: true,
        requirements: {
          hasGitHub: true,
          hasLinkedIn: false,
          hasProfileData: true
        }
      });

      // Step 6: Generate resume
      const mockResumeContent = {
        personalInfo: {
          name: 'John Doe',
          email: 'test@example.com',
          github: 'github.com/testuser'
        },
        summary: 'Experienced full-stack developer with expertise in JavaScript, TypeScript, and Python.',
        skills: ['JavaScript', 'TypeScript', 'Python', 'React', 'Node.js'],
        experience: [
          {
            title: 'Software Engineer',
            company: 'Tech Company',
            startDate: '2022-01',
            endDate: null,
            current: true,
            description: 'Developing modern web applications'
          }
        ],
        projects: [
          {
            name: 'awesome-project',
            description: 'An awesome project showcasing modern web development',
            technologies: ['JavaScript', 'React'],
            github: 'https://github.com/testuser/awesome-project'
          }
        ],
        education: [
          {
            school: 'University of Technology',
            degree: 'Bachelor of Science',
            field: 'Computer Science',
            startDate: '2018-09',
            endDate: '2022-05'
          }
        ]
      };

      // Mock AI service
      const aiService = require('../../services/aiService').default;
      aiService.generateResumeContent.mockResolvedValue(mockResumeContent);

      const generateResponse = await request(app)
        .post('/api/resume/generate')
        .set('Authorization', 'Bearer valid-token')
        .send({
          style: 'professional',
          focusArea: 'full-stack development'
        })
        .expect(200);

      expect(generateResponse.body).toHaveProperty('message', 'Resume generated successfully');
      expect(generateResponse.body.resume).toHaveProperty('content');

      const resumeId = generateResponse.body.resume.id;

      // Verify resume was created in database
      const dbResume = await Resume.findById(resumeId);
      expect(dbResume).toBeTruthy();
      expect(dbResume?.status).toBe('completed');
      expect(dbResume?.content.personalInfo.name).toBe('John Doe');

      // Step 7: Get user's resumes
      const resumesResponse = await request(app)
        .get('/api/resume')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(resumesResponse.body.resumes).toHaveLength(1);
      expect(resumesResponse.body.resumes[0]).toHaveProperty('id', resumeId);

      // Step 8: Get specific resume
      const resumeResponse = await request(app)
        .get(`/api/resume/${resumeId}`)
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(resumeResponse.body).toHaveProperty('id', resumeId);
      expect(resumeResponse.body.content.personalInfo.name).toBe('John Doe');

      // Step 9: Get data summary
      const summaryResponse = await request(app)
        .get('/api/data/summary')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(summaryResponse.body).toHaveProperty('github');
      expect(summaryResponse.body.github).toMatchObject({
        username: 'testuser',
        repositories: 1,
        languages: 3
      });

      // Step 10: Test error handling - try to generate resume without data
      await ProfileData.deleteOne({ clerkId: 'clerk_123' });

      const errorResponse = await request(app)
        .post('/api/resume/generate')
        .set('Authorization', 'Bearer valid-token')
        .send({
          style: 'professional',
          focusArea: 'full-stack development'
        })
        .expect(400);

      expect(errorResponse.body).toHaveProperty('error');
    });

    it('should handle LinkedIn workflow', async () => {
      // Create user with LinkedIn connection
      await User.create({
        clerkId: 'clerk_456',
        email: 'linkedin@example.com',
        linkedinConnected: true,
        linkedinId: 'linkedin-123',
        linkedinToken: 'mock-linkedin-token'
      });

      // Mock authentication for LinkedIn user
      mockClerkClient.verifyToken.mockResolvedValue({ sub: 'clerk_456' } as any);
      mockClerkClient.users.getUser.mockResolvedValue({
        ...mockUser,
        id: 'clerk_456',
        emailAddresses: [{ emailAddress: 'linkedin@example.com' }]
      } as any);

      // Mock LinkedIn data
      const mockLinkedInData = {
        id: 'linkedin-123',
        name: 'Jane Smith',
        headline: 'Senior Software Engineer',
        experience: [
          {
            title: 'Senior Software Engineer',
            company: 'Big Tech Corp',
            startDate: '2021-01',
            endDate: null,
            current: true,
            description: 'Leading development of scalable web applications'
          }
        ],
        education: [
          {
            school: 'Tech University',
            degree: 'Master of Science',
            field: 'Computer Science',
            startDate: '2019-09',
            endDate: '2021-05'
          }
        ],
        skills: ['JavaScript', 'Python', 'AWS', 'Docker']
      };

      // Mock LinkedIn service
      const linkedinService = require('../../services/linkedinService').default;
      linkedinService.processLinkedInData.mockResolvedValue(mockLinkedInData);

      // Process LinkedIn data
      const processResponse = await request(app)
        .post('/api/data/linkedin/process')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(processResponse.body).toHaveProperty('success', true);

      // Generate resume with LinkedIn data
      const mockResumeContent = {
        personalInfo: {
          name: 'Jane Smith',
          email: 'linkedin@example.com'
        },
        summary: 'Senior software engineer with expertise in scalable web applications.',
        skills: ['JavaScript', 'Python', 'AWS', 'Docker'],
        experience: mockLinkedInData.experience,
        projects: [],
        education: mockLinkedInData.education
      };

      const aiService = require('../../services/aiService').default;
      aiService.generateResumeContent.mockResolvedValue(mockResumeContent);

      const generateResponse = await request(app)
        .post('/api/resume/generate')
        .set('Authorization', 'Bearer valid-token')
        .send({
          style: 'modern',
          focusArea: 'backend development'
        })
        .expect(200);

      expect(generateResponse.body.resume.content.personalInfo.name).toBe('Jane Smith');
    });

    it('should handle combined GitHub and LinkedIn data', async () => {
      // Create user with both connections
      const combinedUser = await User.create({
        clerkId: 'clerk_789',
        email: 'combined@example.com',
        githubConnected: true,
        linkedinConnected: true,
        githubUsername: 'fullstackdev',
        linkedinId: 'linkedin-789'
      });

      // Mock authentication
      mockClerkClient.verifyToken.mockResolvedValue({ sub: 'clerk_789' } as any);
      mockClerkClient.users.getUser.mockResolvedValue({
        ...mockUser,
        id: 'clerk_789',
        emailAddresses: [{ emailAddress: 'combined@example.com' }]
      } as any);

      // Create combined profile data
      await ProfileData.create({
        userId: combinedUser._id,
        clerkId: 'clerk_789',
        github: {
          username: 'fullstackdev',
          repositories: [
            {
              name: 'web-app',
              description: 'Full-stack web application',
              language: 'TypeScript',
              stars: 50,
              forks: 10,
              url: 'https://github.com/fullstackdev/web-app',
              topics: ['typescript', 'react', 'node']
            }
          ],
          languages: ['TypeScript', 'JavaScript', 'Python'],
          contributions: 300,
          bio: 'Full-stack developer'
        },
        linkedin: {
          name: 'Alex Johnson',
          headline: 'Full-Stack Developer',
          experience: [
            {
              title: 'Full-Stack Developer',
              company: 'Startup Inc',
              startDate: '2020-06',
              endDate: null,
              current: true,
              description: 'Building modern web applications'
            }
          ],
          education: [
            {
              school: 'Code Academy',
              degree: 'Certificate',
              field: 'Web Development',
              startDate: '2020-01',
              endDate: '2020-05'
            }
          ],
          skills: ['React', 'Node.js', 'MongoDB']
        }
      });

      // Check data completeness
      const completenessResponse = await request(app)
        .get('/api/data/completeness')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(completenessResponse.body).toMatchObject({
        hasGitHub: true,
        hasLinkedIn: true,
        canGenerateResume: true,
        missingData: []
      });

      // Generate resume with combined data
      const mockCombinedContent = {
        personalInfo: {
          name: 'Alex Johnson',
          email: 'combined@example.com',
          github: 'github.com/fullstackdev'
        },
        summary: 'Full-stack developer with strong GitHub presence and professional experience.',
        skills: ['TypeScript', 'JavaScript', 'Python', 'React', 'Node.js', 'MongoDB'],
        experience: [
          {
            title: 'Full-Stack Developer',
            company: 'Startup Inc',
            startDate: '2020-06',
            endDate: null,
            current: true,
            description: 'Building modern web applications'
          }
        ],
        projects: [
          {
            name: 'web-app',
            description: 'Full-stack web application showcasing modern development practices',
            technologies: ['TypeScript', 'React', 'Node.js']
          }
        ],
        education: [
          {
            school: 'Code Academy',
            degree: 'Certificate',
            field: 'Web Development',
            startDate: '2020-01',
            endDate: '2020-05'
          }
        ]
      };

      const aiService = require('../../services/aiService').default;
      aiService.generateResumeContent.mockResolvedValue(mockCombinedContent);

      const generateResponse = await request(app)
        .post('/api/resume/generate')
        .set('Authorization', 'Bearer valid-token')
        .send({
          style: 'technical',
          focusArea: 'full-stack development'
        })
        .expect(200);

      expect(generateResponse.body.resume.content.skills).toContain('TypeScript');
      expect(generateResponse.body.resume.content.skills).toContain('React');
      expect(generateResponse.body.resume.content.projects).toHaveLength(1);
      expect(generateResponse.body.resume.content.experience).toHaveLength(1);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle authentication failures', async () => {
      mockClerkClient.verifyToken.mockRejectedValue(new Error('Invalid token'));

      const response = await request(app)
        .get('/api/auth/user')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Authentication failed');
    });

    it('should handle missing profile data', async () => {
      // Create user without profile data
      await User.create({
        clerkId: 'clerk_no_data',
        email: 'nodata@example.com',
        githubConnected: false,
        linkedinConnected: false
      });

      mockClerkClient.verifyToken.mockResolvedValue({ sub: 'clerk_no_data' } as any);

      const response = await request(app)
        .post('/api/resume/generate')
        .set('Authorization', 'Bearer valid-token')
        .send({
          style: 'professional',
          focusArea: 'full-stack development'
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    it('should handle AI service failures', async () => {
      // Create user with profile data
      const user = await User.create({
        clerkId: 'clerk_ai_fail',
        email: 'aifail@example.com',
        githubConnected: true
      });

      await ProfileData.create({
        userId: user._id,
        clerkId: 'clerk_ai_fail',
        github: {
          username: 'testuser',
          repositories: [],
          languages: ['JavaScript'],
          contributions: 10,
          bio: 'Developer'
        }
      });

      mockClerkClient.verifyToken.mockResolvedValue({ sub: 'clerk_ai_fail' } as any);

      // Mock AI service failure
      const aiService = require('../../services/aiService').default;
      aiService.generateResumeContent.mockRejectedValue(new Error('AI service unavailable'));

      const response = await request(app)
        .post('/api/resume/generate')
        .set('Authorization', 'Bearer valid-token')
        .send({
          style: 'professional',
          focusArea: 'full-stack development'
        })
        .expect(500);

      expect(response.body).toHaveProperty('error');

      // Verify resume was marked as failed
      const failedResume = await Resume.findOne({ clerkId: 'clerk_ai_fail' });
      expect(failedResume?.status).toBe('failed');
    });
  });
});
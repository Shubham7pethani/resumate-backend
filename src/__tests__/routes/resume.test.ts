import request from 'supertest';
import app from '../../index';
import User from '../../models/User';
import Resume from '../../models/Resume';
import ProfileData from '../../models/ProfileData';
import { clerkClient } from '@clerk/express';

// Mock Clerk
jest.mock('@clerk/express', () => ({
  clerkClient: {
    verifyToken: jest.fn(),
    users: {
      getUser: jest.fn()
    }
  }
}));

// Mock AI service
jest.mock('../../services/aiService', () => ({
  default: {
    generateResumeContent: jest.fn()
  }
}));

const mockClerkClient = clerkClient as jest.Mocked<typeof clerkClient>;

describe('Resume Routes', () => {
  let testUser: any;
  let testProfileData: any;

  beforeEach(async () => {
    jest.clearAllMocks();

    // Create test user
    testUser = await User.create({
      clerkId: 'clerk_123',
      email: 'test@example.com',
      firstName: 'John',
      lastName: 'Doe',
      githubConnected: true,
      linkedinConnected: true
    });

    // Create test profile data
    testProfileData = await ProfileData.create({
      userId: testUser._id,
      clerkId: 'clerk_123',
      github: {
        username: 'testuser',
        repositories: [
          {
            name: 'test-repo',
            description: 'A test repository',
            language: 'JavaScript',
            stars: 10,
            forks: 5,
            url: 'https://github.com/testuser/test-repo',
            topics: ['web', 'javascript']
          }
        ],
        languages: ['JavaScript', 'TypeScript'],
        contributions: 100,
        bio: 'Test developer'
      },
      linkedin: {
        name: 'John Doe',
        headline: 'Software Developer',
        experience: [
          {
            title: 'Software Engineer',
            company: 'Test Company',
            startDate: '2022-01',
            endDate: null,
            current: true,
            description: 'Developing software'
          }
        ],
        education: [
          {
            school: 'Test University',
            degree: 'Bachelor of Science',
            field: 'Computer Science',
            startDate: '2018-09',
            endDate: '2022-05'
          }
        ],
        skills: ['JavaScript', 'React', 'Node.js']
      }
    });

    // Mock authentication
    mockClerkClient.verifyToken.mockResolvedValue({ sub: 'clerk_123' } as any);
  });

  describe('POST /api/resume/generate', () => {
    it('should generate resume successfully', async () => {
      const mockResumeContent = {
        personalInfo: {
          name: 'John Doe',
          email: 'test@example.com'
        },
        summary: 'Experienced software developer',
        skills: ['JavaScript', 'React'],
        experience: [],
        projects: [],
        education: []
      };

      // Mock AI service
      const aiService = require('../../services/aiService').default;
      aiService.generateResumeContent.mockResolvedValue(mockResumeContent);

      const response = await request(app)
        .post('/api/resume/generate')
        .set('Authorization', 'Bearer valid-token')
        .send({
          style: 'professional',
          focusArea: 'full-stack development'
        })
        .expect(200);

      expect(response.body).toHaveProperty('message', 'Resume generated successfully');
      expect(response.body.resume).toHaveProperty('content');
      expect(response.body.resume.content).toMatchObject(mockResumeContent);
    });

    it('should return 400 when no profile data exists', async () => {
      // Delete profile data
      await ProfileData.deleteOne({ clerkId: 'clerk_123' });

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

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .post('/api/resume/generate')
        .send({
          style: 'professional',
          focusArea: 'full-stack development'
        })
        .expect(401);

      expect(response.body).toHaveProperty('error', 'No token provided');
    });
  });

  describe('GET /api/resume', () => {
    it('should return user resumes', async () => {
      // Create test resumes
      await Resume.create([
        {
          userId: testUser._id,
          clerkId: 'clerk_123',
          content: {
            personalInfo: { name: 'John Doe', email: 'test@example.com' },
            summary: 'Test summary',
            skills: [],
            experience: [],
            projects: [],
            education: []
          },
          status: 'completed'
        },
        {
          userId: testUser._id,
          clerkId: 'clerk_123',
          content: {
            personalInfo: { name: 'John Doe', email: 'test@example.com' },
            summary: 'Another summary',
            skills: [],
            experience: [],
            projects: [],
            education: []
          },
          status: 'generating'
        }
      ]);

      const response = await request(app)
        .get('/api/resume')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(response.body).toHaveProperty('resumes');
      expect(response.body.resumes).toHaveLength(2);
      expect(response.body).toHaveProperty('total', 2);
    });
  });

  describe('GET /api/resume/:resumeId', () => {
    it('should return specific resume', async () => {
      const resume = await Resume.create({
        userId: testUser._id,
        clerkId: 'clerk_123',
        content: {
          personalInfo: { name: 'John Doe', email: 'test@example.com' },
          summary: 'Test summary',
          skills: ['JavaScript'],
          experience: [],
          projects: [],
          education: []
        },
        status: 'completed'
      });

      const response = await request(app)
        .get(`/api/resume/${resume._id}`)
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(response.body).toHaveProperty('id', resume._id.toString());
      expect(response.body).toHaveProperty('content');
      expect(response.body.content).toHaveProperty('summary', 'Test summary');
    });

    it('should return 404 for non-existent resume', async () => {
      const fakeId = '507f1f77bcf86cd799439011';

      const response = await request(app)
        .get(`/api/resume/${fakeId}`)
        .set('Authorization', 'Bearer valid-token')
        .expect(404);

      expect(response.body).toHaveProperty('error', 'Resume not found');
    });
  });

  describe('DELETE /api/resume/:resumeId', () => {
    it('should delete resume successfully', async () => {
      const resume = await Resume.create({
        userId: testUser._id,
        clerkId: 'clerk_123',
        content: {
          personalInfo: { name: 'John Doe', email: 'test@example.com' },
          summary: 'Test summary',
          skills: [],
          experience: [],
          projects: [],
          education: []
        },
        status: 'completed'
      });

      const response = await request(app)
        .delete(`/api/resume/${resume._id}`)
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(response.body).toHaveProperty('message', 'Resume deleted successfully');

      // Verify resume is deleted
      const deletedResume = await Resume.findById(resume._id);
      expect(deletedResume).toBeNull();
    });
  });

  describe('GET /api/resume/check/eligibility', () => {
    it('should return eligibility status', async () => {
      const response = await request(app)
        .get('/api/resume/check/eligibility')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(response.body).toHaveProperty('canGenerate');
      expect(response.body).toHaveProperty('requirements');
      expect(response.body.requirements).toHaveProperty('hasGitHub');
      expect(response.body.requirements).toHaveProperty('hasLinkedIn');
      expect(response.body.requirements).toHaveProperty('hasProfileData');
    });
  });

  describe('GET /api/resume/admin/stats', () => {
    it('should return resume statistics', async () => {
      // Create test resumes with different statuses
      await Resume.create([
        {
          userId: testUser._id,
          clerkId: 'clerk_123',
          content: {
            personalInfo: { name: 'Test', email: 'test@example.com' },
            summary: '',
            skills: [],
            experience: [],
            projects: [],
            education: []
          },
          status: 'completed'
        },
        {
          userId: testUser._id,
          clerkId: 'clerk_123',
          content: {
            personalInfo: { name: 'Test', email: 'test@example.com' },
            summary: '',
            skills: [],
            experience: [],
            projects: [],
            education: []
          },
          status: 'generating'
        },
        {
          userId: testUser._id,
          clerkId: 'clerk_123',
          content: {
            personalInfo: { name: 'Test', email: 'test@example.com' },
            summary: '',
            skills: [],
            experience: [],
            projects: [],
            education: []
          },
          status: 'failed'
        }
      ]);

      const response = await request(app)
        .get('/api/resume/admin/stats')
        .expect(200);

      expect(response.body).toMatchObject({
        totalResumes: 3,
        completedResumes: 1,
        generatingResumes: 1,
        failedResumes: 1
      });
    });
  });
});
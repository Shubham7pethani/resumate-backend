import { LinkedInService } from '../services/linkedinService';
import axios from 'axios';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('LinkedInService', () => {
  let linkedinService: LinkedInService;

  beforeEach(() => {
    linkedinService = new LinkedInService();
    jest.clearAllMocks();
  });

  describe('generateAuthUrl', () => {
    it('should generate correct authorization URL', () => {
      const state = 'test-state-123';
      const authUrl = linkedinService.generateAuthUrl(state);
      
      expect(authUrl).toContain('https://www.linkedin.com/oauth/v2/authorization');
      expect(authUrl).toContain(`state=${state}`);
      expect(authUrl).toContain('scope=r_liteprofile%20r_emailaddress%20w_member_social');
    });
  });

  describe('exchangeCodeForToken', () => {
    it('should exchange code for access token successfully', async () => {
      const mockResponse = {
        data: {
          access_token: 'test-linkedin-token-123',
          token_type: 'Bearer',
          expires_in: 5184000
        }
      };

      mockedAxios.post.mockResolvedValue(mockResponse);

      const token = await linkedinService.exchangeCodeForToken('test-code');

      expect(token).toBe('test-linkedin-token-123');
      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://www.linkedin.com/oauth/v2/accessToken',
        expect.any(URLSearchParams),
        expect.objectContaining({
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json'
          }
        })
      );
    });

    it('should handle OAuth errors', async () => {
      const mockResponse = {
        data: {
          error: 'invalid_grant',
          error_description: 'The provided authorization grant is invalid'
        }
      };

      mockedAxios.post.mockResolvedValue(mockResponse);

      await expect(linkedinService.exchangeCodeForToken('invalid-code'))
        .rejects.toThrow('LinkedIn OAuth error: The provided authorization grant is invalid');
    });
  });

  describe('getUserProfile', () => {
    it('should fetch user profile successfully', async () => {
      const mockProfile = {
        id: 'linkedin-user-123',
        firstName: {
          localized: {
            en_US: 'John'
          }
        },
        lastName: {
          localized: {
            en_US: 'Doe'
          }
        },
        headline: 'Software Engineer at Tech Company',
        summary: 'Experienced software developer',
        location: {
          name: 'San Francisco, CA'
        },
        industry: 'Technology'
      };

      mockedAxios.get.mockResolvedValue({ data: mockProfile });

      const profile = await linkedinService.getUserProfile('test-token');

      expect(profile).toEqual(mockProfile);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('https://api.linkedin.com/v2/people/~'),
        expect.objectContaining({
          headers: {
            Authorization: 'Bearer test-token',
            Accept: 'application/json'
          }
        })
      );
    });

    it('should handle API errors', async () => {
      mockedAxios.get.mockRejectedValue(new Error('API Error'));

      await expect(linkedinService.getUserProfile('invalid-token'))
        .rejects.toThrow('Failed to fetch LinkedIn user profile');
    });
  });

  describe('getUserEmail', () => {
    it('should fetch user email successfully', async () => {
      const mockEmailResponse = {
        elements: [
          {
            'handle~': {
              emailAddress: 'john.doe@example.com'
            }
          }
        ]
      };

      mockedAxios.get.mockResolvedValue({ data: mockEmailResponse });

      const email = await linkedinService.getUserEmail('test-token');

      expect(email).toBe('john.doe@example.com');
    });

    it('should return empty string if email not found', async () => {
      const mockEmailResponse = {
        elements: []
      };

      mockedAxios.get.mockResolvedValue({ data: mockEmailResponse });

      const email = await linkedinService.getUserEmail('test-token');

      expect(email).toBe('');
    });

    it('should handle API errors gracefully', async () => {
      mockedAxios.get.mockRejectedValue(new Error('API Error'));

      const email = await linkedinService.getUserEmail('test-token');

      expect(email).toBe('');
    });
  });

  describe('processLinkedInData', () => {
    it('should process complete LinkedIn data', async () => {
      const mockProfile = {
        id: 'linkedin-user-123',
        firstName: {
          localized: {
            en_US: 'John'
          }
        },
        lastName: {
          localized: {
            en_US: 'Doe'
          }
        },
        headline: 'Software Engineer',
        summary: 'Experienced developer',
        location: {
          name: 'San Francisco, CA'
        },
        industry: 'Technology'
      };

      const mockEmailResponse = {
        elements: [
          {
            'handle~': {
              emailAddress: 'john.doe@example.com'
            }
          }
        ]
      };

      // Mock all API calls
      mockedAxios.get
        .mockResolvedValueOnce({ data: mockProfile }) // getUserProfile
        .mockResolvedValueOnce({ data: mockEmailResponse }) // getUserEmail
        .mockResolvedValueOnce({ data: { positions: { values: [] } } }) // getUserPositions
        .mockResolvedValueOnce({ data: { educations: { values: [] } } }) // getUserEducation
        .mockResolvedValueOnce({ data: { skills: { values: [] } } }); // getUserSkills

      const result = await linkedinService.processLinkedInData('test-token');

      expect(result).toEqual({
        id: 'linkedin-user-123',
        name: 'John Doe',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        headline: 'Software Engineer',
        summary: 'Experienced developer',
        location: 'San Francisco, CA',
        industry: 'Technology',
        experience: [],
        education: [],
        skills: []
      });
    });
  });

  describe('createMockLinkedInData', () => {
    it('should create mock LinkedIn data for development', () => {
      const mockProfile = {
        id: 'test-id',
        firstName: {
          localized: {
            en_US: 'John'
          }
        },
        lastName: {
          localized: {
            en_US: 'Doe'
          }
        },
        headline: 'Software Engineer',
        summary: 'Test summary',
        location: {
          name: 'Test Location'
        },
        industry: 'Technology'
      };

      const result = linkedinService.createMockLinkedInData(mockProfile);

      expect(result).toHaveProperty('id', 'test-id');
      expect(result).toHaveProperty('name', 'John Doe');
      expect(result).toHaveProperty('email', 'user@example.com');
      expect(result).toHaveProperty('experience');
      expect(result).toHaveProperty('education');
      expect(result).toHaveProperty('skills');
      expect(Array.isArray(result.experience)).toBe(true);
      expect(Array.isArray(result.education)).toBe(true);
      expect(Array.isArray(result.skills)).toBe(true);
    });
  });
});
import { GitHubService } from '../services/githubService';
import axios from 'axios';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('GitHubService', () => {
  let githubService: GitHubService;

  beforeEach(() => {
    githubService = new GitHubService();
    jest.clearAllMocks();
  });

  describe('generateAuthUrl', () => {
    it('should generate correct authorization URL', () => {
      const state = 'test-state-123';
      const authUrl = githubService.generateAuthUrl(state);
      
      expect(authUrl).toContain('https://github.com/login/oauth/authorize');
      expect(authUrl).toContain(`state=${state}`);
      expect(authUrl).toContain('scope=user%3Aemail%2Cpublic_repo%2Cread%3Auser');
    });
  });

  describe('exchangeCodeForToken', () => {
    it('should exchange code for access token successfully', async () => {
      const mockResponse = {
        data: {
          access_token: 'test-token-123',
          token_type: 'bearer'
        }
      };

      mockedAxios.post.mockResolvedValue(mockResponse);

      const token = await githubService.exchangeCodeForToken('test-code');

      expect(token).toBe('test-token-123');
      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://github.com/login/oauth/access_token',
        expect.objectContaining({
          code: 'test-code'
        }),
        expect.objectContaining({
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json'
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

      await expect(githubService.exchangeCodeForToken('invalid-code'))
        .rejects.toThrow('GitHub OAuth error: The provided authorization grant is invalid');
    });
  });

  describe('getUserProfile', () => {
    it('should fetch user profile successfully', async () => {
      const mockProfile = {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        followers: 10,
        following: 5,
        public_repos: 20
      };

      mockedAxios.get.mockResolvedValue({ data: mockProfile });

      const profile = await githubService.getUserProfile('test-token');

      expect(profile).toEqual(mockProfile);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.github.com/user',
        expect.objectContaining({
          headers: {
            Authorization: 'Bearer test-token',
            Accept: 'application/vnd.github.v3+json'
          }
        })
      );
    });

    it('should handle API errors', async () => {
      mockedAxios.get.mockRejectedValue(new Error('API Error'));

      await expect(githubService.getUserProfile('invalid-token'))
        .rejects.toThrow('Failed to fetch GitHub user profile');
    });
  });

  describe('getUserRepositories', () => {
    it('should fetch user repositories successfully', async () => {
      const mockRepos = [
        {
          name: 'repo1',
          description: 'Test repo 1',
          language: 'JavaScript',
          stargazers_count: 5,
          forks_count: 2,
          html_url: 'https://github.com/testuser/repo1',
          topics: ['web', 'javascript']
        },
        {
          name: 'repo2',
          description: 'Test repo 2',
          language: 'Python',
          stargazers_count: 10,
          forks_count: 3,
          html_url: 'https://github.com/testuser/repo2',
          topics: ['python', 'api']
        }
      ];

      mockedAxios.get.mockResolvedValue({ data: mockRepos });

      const repos = await githubService.getUserRepositories('test-token', 'testuser');

      expect(repos).toEqual(mockRepos);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.github.com/users/testuser/repos',
        expect.objectContaining({
          headers: {
            Authorization: 'Bearer test-token',
            Accept: 'application/vnd.github.v3+json'
          },
          params: {
            sort: 'updated',
            per_page: 100,
            type: 'owner'
          }
        })
      );
    });
  });

  describe('getUserLanguages', () => {
    it('should extract languages from repositories', async () => {
      const mockRepos = [
        { name: 'repo1', language: 'JavaScript', stargazers_count: 5, forks_count: 2, languages_url: 'https://api.github.com/repos/testuser/repo1/languages' },
        { name: 'repo2', language: 'Python', stargazers_count: 0, forks_count: 0, languages_url: 'https://api.github.com/repos/testuser/repo2/languages' },
        { name: 'repo3', language: null, stargazers_count: 0, forks_count: 0, languages_url: 'https://api.github.com/repos/testuser/repo3/languages' }
      ];

      // Mock language API response for starred repo
      mockedAxios.get.mockResolvedValue({
        data: {
          'JavaScript': 15000,
          'CSS': 3000,
          'HTML': 1000
        }
      });

      const languages = await githubService.getUserLanguages('test-token', mockRepos);

      expect(languages).toContain('JavaScript');
      expect(languages).toContain('Python');
      expect(languages).toContain('CSS');
      expect(languages).toContain('HTML');
    });
  });

  describe('processGitHubData', () => {
    it('should process complete GitHub data', async () => {
      const mockProfile = {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        followers: 10,
        following: 5,
        public_repos: 20
      };

      const mockRepos = [
        {
          name: 'repo1',
          description: 'Test repo 1',
          language: 'JavaScript',
          stargazers_count: 5,
          forks_count: 2,
          html_url: 'https://github.com/testuser/repo1',
          topics: ['web'],
          languages_url: 'https://api.github.com/repos/testuser/repo1/languages'
        }
      ];

      const mockEvents = [
        { type: 'PushEvent', created_at: new Date().toISOString() }
      ];

      // Mock API calls
      mockedAxios.get
        .mockResolvedValueOnce({ data: mockProfile }) // getUserProfile
        .mockResolvedValueOnce({ data: mockRepos }) // getUserRepositories
        .mockResolvedValueOnce({ data: { 'JavaScript': 15000 } }) // getUserLanguages
        .mockResolvedValueOnce({ data: mockEvents }); // getUserContributions

      const result = await githubService.processGitHubData('test-token');

      expect(result).toEqual({
        username: 'testuser',
        repositories: [{
          name: 'repo1',
          description: 'Test repo 1',
          language: 'JavaScript',
          stars: 5,
          forks: 2,
          url: 'https://github.com/testuser/repo1',
          topics: ['web']
        }],
        languages: ['JavaScript'],
        contributions: 1,
        bio: 'Test bio',
        followers: 10,
        following: 5,
        publicRepos: 20
      });
    });
  });
});
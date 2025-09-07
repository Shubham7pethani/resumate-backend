import axios from 'axios';
import crypto from 'crypto';

export class GitHubService {
  private clientId: string;
  private clientSecret: string;
  private redirectUri: string;

  constructor() {
    this.clientId = process.env.GITHUB_CLIENT_ID || '';
    this.clientSecret = process.env.GITHUB_CLIENT_SECRET || '';
    // Redirect to backend route which handles the callback
    this.redirectUri = `${process.env.BACKEND_URL || 'http://localhost:5000'}/api/github/callback`;
  }

  /**
   * Generate GitHub OAuth authorization URL
   */
  generateAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      scope: 'user:email,public_repo,read:user',
      state,
      allow_signup: 'false'
    });

    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(code: string): Promise<string> {
    try {
      const response = await axios.post(
        'https://github.com/login/oauth/access_token',
        {
          client_id: this.clientId,
          client_secret: this.clientSecret,
          code,
          redirect_uri: this.redirectUri
        },
        {
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.error) {
        throw new Error(`GitHub OAuth error: ${response.data.error_description}`);
      }

      return response.data.access_token;
    } catch (error) {
      console.error('Error exchanging code for token:', error);
      throw new Error('Failed to exchange authorization code for access token');
    }
  }

  /**
   * Get user profile from GitHub API
   */
  async getUserProfile(accessToken: string): Promise<any> {
    try {
      const response = await axios.get('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/vnd.github.v3+json'
        }
      });

      return response.data;
    } catch (error) {
      console.error('Error fetching GitHub user profile:', error);
      throw new Error('Failed to fetch GitHub user profile');
    }
  }

  /**
   * Get user repositories from GitHub API
   */
  async getUserRepositories(accessToken: string, username: string): Promise<any[]> {
    try {
      const response = await axios.get(
        `https://api.github.com/users/${username}/repos`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/vnd.github.v3+json'
          },
          params: {
            sort: 'updated',
            per_page: 100,
            type: 'owner'
          }
        }
      );

      return response.data;
    } catch (error) {
      console.error('Error fetching GitHub repositories:', error);
      throw new Error('Failed to fetch GitHub repositories');
    }
  }

  /**
   * Get user's programming languages from repositories
   */
  async getUserLanguages(accessToken: string, repositories: any[]): Promise<string[]> {
    try {
      const languageSet = new Set<string>();

      // Get languages from repository data
      repositories.forEach(repo => {
        if (repo.language) {
          languageSet.add(repo.language);
        }
      });

      // For top repositories, get detailed language stats
      const topRepos = repositories
        .filter(repo => repo.stargazers_count > 0 || repo.forks_count > 0)
        .slice(0, 10);

      for (const repo of topRepos) {
        try {
          const langResponse = await axios.get(repo.languages_url, {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: 'application/vnd.github.v3+json'
            }
          });

          Object.keys(langResponse.data).forEach(lang => {
            languageSet.add(lang);
          });
        } catch (error) {
          // Continue if individual repo language fetch fails
          console.warn(`Failed to fetch languages for repo ${repo.name}`);
        }
      }

      return Array.from(languageSet);
    } catch (error) {
      console.error('Error fetching GitHub languages:', error);
      throw new Error('Failed to fetch GitHub languages');
    }
  }

  /**
   * Get user's contribution stats
   */
  async getUserContributions(accessToken: string, username: string): Promise<number> {
    try {
      // GitHub doesn't provide direct API for contribution count
      // We'll estimate based on recent activity
      const response = await axios.get(
        `https://api.github.com/users/${username}/events/public`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/vnd.github.v3+json'
          },
          params: {
            per_page: 100
          }
        }
      );

      // Count push events in the last year as a rough estimate
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

      const recentContributions = response.data.filter((event: any) => {
        return event.type === 'PushEvent' && 
               new Date(event.created_at) > oneYearAgo;
      });

      return recentContributions.length;
    } catch (error) {
      console.error('Error fetching GitHub contributions:', error);
      // Return 0 if we can't fetch contributions
      return 0;
    }
  }

  /**
   * Generate secure state parameter for OAuth
   */
  generateState(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Validate state parameter
   */
  validateState(receivedState: string, expectedState: string): boolean {
    return receivedState === expectedState;
  }

  /**
   * Process and structure GitHub data for storage
   */
  async processGitHubData(accessToken: string): Promise<any> {
    try {
      // Get user profile
      const profile = await this.getUserProfile(accessToken);
      
      // Get repositories
      const repositories = await this.getUserRepositories(accessToken, profile.login);
      
      // Get languages
      const languages = await this.getUserLanguages(accessToken, repositories);
      
      // Get contributions estimate
      const contributions = await this.getUserContributions(accessToken, profile.login);

      // Process repositories data
      const processedRepos = repositories.map(repo => ({
        name: repo.name,
        description: repo.description || '',
        language: repo.language || '',
        stars: repo.stargazers_count || 0,
        forks: repo.forks_count || 0,
        url: repo.html_url,
        topics: repo.topics || []
      }));

      return {
        username: profile.login,
        repositories: processedRepos,
        languages,
        contributions,
        bio: profile.bio || '',
        followers: profile.followers || 0,
        following: profile.following || 0,
        publicRepos: profile.public_repos || 0
      };
    } catch (error) {
      console.error('Error processing GitHub data:', error);
      throw new Error('Failed to process GitHub data');
    }
  }
}

export default new GitHubService();

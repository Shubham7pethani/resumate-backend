import express from 'express';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth';
import githubService from '../services/githubService';
import userService from '../services/userService';

const router = express.Router();

// Store state temporarily (in production, use Redis or database)
const stateStore = new Map<string, { clerkId: string; timestamp: number }>();

// Clean up expired states (older than 10 minutes)
setInterval(() => {
  const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
  for (const [state, data] of stateStore.entries()) {
    if (data.timestamp < tenMinutesAgo) {
      stateStore.delete(state);
    }
  }
}, 5 * 60 * 1000); // Clean every 5 minutes

/**
 * Initiate GitHub OAuth flow
 */
router.post('/connect', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Generate secure state parameter
    const state = githubService.generateState();
    
    // Store state with user ID and timestamp
    stateStore.set(state, {
      clerkId: req.userId,
      timestamp: Date.now()
    });

    // Generate authorization URL
    const authUrl = githubService.generateAuthUrl(state);

    res.json({
      authUrl,
      state
    });
  } catch (error) {
    console.error('Error initiating GitHub OAuth:', error);
    res.status(500).json({ error: 'Failed to initiate GitHub connection' });
  }
});

/**
 * Handle GitHub OAuth callback
 */
router.get('/callback', async (req, res) => {
  try {
    const { code, state } = req.query;

    if (!code || !state) {
      return res.status(400).json({ error: 'Missing authorization code or state' });
    }

    // Validate state parameter
    const stateData = stateStore.get(state as string);
    if (!stateData) {
      return res.status(400).json({ error: 'Invalid or expired state parameter' });
    }

    // Clean up used state
    stateStore.delete(state as string);

    // Exchange code for access token
    const accessToken = await githubService.exchangeCodeForToken(code as string);

    // Get user profile to get username
    const profile = await githubService.getUserProfile(accessToken);

    // Update user's GitHub connection in database
    await userService.updateGitHubConnection(
      stateData.clerkId,
      true,
      accessToken,
      profile.login
    );

    // Redirect to frontend with success
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/dashboard?github=connected`);
  } catch (error) {
    console.error('Error handling GitHub callback:', error);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/dashboard?github=error`);
  }
});

/**
 * Disconnect GitHub account
 */
router.post('/disconnect', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Update user's GitHub connection status
    await userService.updateGitHubConnection(req.userId, false);

    res.json({
      message: 'GitHub account disconnected successfully'
    });
  } catch (error) {
    console.error('Error disconnecting GitHub:', error);
    res.status(500).json({ error: 'Failed to disconnect GitHub account' });
  }
});

/**
 * Get GitHub connection status
 */
router.get('/status', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const user = await userService.getUserByClerkId(req.userId);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      connected: user.githubConnected,
      username: user.githubUsername
    });
  } catch (error) {
    console.error('Error fetching GitHub status:', error);
    res.status(500).json({ error: 'Failed to fetch GitHub connection status' });
  }
});

/**
 * Test GitHub API connection (for debugging)
 */
router.get('/test', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const user = await userService.getUserWithTokens(req.userId);
    
    if (!user || !user.githubConnected || !user.githubToken) {
      return res.status(400).json({ error: 'GitHub not connected' });
    }

    // Test API call
    const profile = await githubService.getUserProfile(user.githubToken);
    
    res.json({
      message: 'GitHub API connection successful',
      username: profile.login,
      name: profile.name,
      publicRepos: profile.public_repos
    });
  } catch (error) {
    console.error('Error testing GitHub API:', error);
    res.status(500).json({ error: 'GitHub API test failed' });
  }
});

/**
 * Fetch GitHub data for the authenticated user
 */
router.post('/fetch-data', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const user = await userService.getUserWithTokens(req.userId);
    
    if (!user || !user.githubConnected || !user.githubToken) {
      return res.status(400).json({ error: 'GitHub not connected' });
    }

    // Process GitHub data
    const githubData = await githubService.processGitHubData(user.githubToken);
    
    res.json({
      message: 'GitHub data fetched successfully',
      data: {
        username: githubData.username,
        repositories: githubData.repositories.length,
        languages: githubData.languages.length,
        contributions: githubData.contributions,
        followers: githubData.followers,
        publicRepos: githubData.publicRepos
      }
    });
  } catch (error) {
    console.error('Error fetching GitHub data:', error);
    res.status(500).json({ error: 'Failed to fetch GitHub data' });
  }
});

/**
 * Get user's repositories
 */
router.get('/repositories', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const user = await userService.getUserWithTokens(req.userId);
    
    if (!user || !user.githubConnected || !user.githubToken) {
      return res.status(400).json({ error: 'GitHub not connected' });
    }

    const repositories = await githubService.getUserRepositories(
      user.githubToken, 
      user.githubUsername!
    );

    // Process and return repository data
    const processedRepos = repositories.map(repo => ({
      name: repo.name,
      description: repo.description || '',
      language: repo.language || '',
      stars: repo.stargazers_count || 0,
      forks: repo.forks_count || 0,
      url: repo.html_url,
      topics: repo.topics || [],
      updatedAt: repo.updated_at
    }));

    res.json({
      repositories: processedRepos,
      total: processedRepos.length
    });
  } catch (error) {
    console.error('Error fetching repositories:', error);
    res.status(500).json({ error: 'Failed to fetch repositories' });
  }
});

/**
 * Get user's programming languages
 */
router.get('/languages', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const user = await userService.getUserWithTokens(req.userId);
    
    if (!user || !user.githubConnected || !user.githubToken) {
      return res.status(400).json({ error: 'GitHub not connected' });
    }

    // Get repositories first
    const repositories = await githubService.getUserRepositories(
      user.githubToken, 
      user.githubUsername!
    );

    // Get languages from repositories
    const languages = await githubService.getUserLanguages(user.githubToken, repositories);

    res.json({
      languages,
      total: languages.length
    });
  } catch (error) {
    console.error('Error fetching languages:', error);
    res.status(500).json({ error: 'Failed to fetch programming languages' });
  }
});

export default router;
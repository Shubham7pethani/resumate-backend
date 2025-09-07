import express from 'express';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth';
import linkedinService from '../services/linkedinService';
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
 * Initiate LinkedIn OAuth flow
 */
router.post('/connect', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Generate secure state parameter
    const state = linkedinService.generateState();
    
    // Store state with user ID and timestamp
    stateStore.set(state, {
      clerkId: req.userId,
      timestamp: Date.now()
    });

    // Generate authorization URL
    const authUrl = linkedinService.generateAuthUrl(state);

    res.json({
      authUrl,
      state
    });
  } catch (error) {
    console.error('Error initiating LinkedIn OAuth:', error);
    res.status(500).json({ error: 'Failed to initiate LinkedIn connection' });
  }
});

/**
 * Handle LinkedIn OAuth callback
 */
router.get('/callback', async (req, res) => {
  try {
    const { code, state, error, error_description } = req.query as Record<string, string>;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    // If LinkedIn returned an error, redirect to frontend with details
    if (error) {
      if (state) stateStore.delete(state);
      const reason = encodeURIComponent(error_description || error);
      return res.redirect(`${frontendUrl}/dashboard?linkedin=error&reason=${reason}`);
    }

    // Missing params
    if (!code || !state) {
      return res.redirect(`${frontendUrl}/dashboard?linkedin=error&reason=missing_params`);
    }

    // Validate state parameter
    const stateData = stateStore.get(state);
    if (!stateData) {
      return res.redirect(`${frontendUrl}/dashboard?linkedin=error&reason=invalid_state`);
    }

    // Clean up used state
    stateStore.delete(state);

    // Exchange code for access token
    const accessToken = await linkedinService.exchangeCodeForToken(code);

    // Get user profile to get LinkedIn ID
    const profile = await linkedinService.getUserProfile(accessToken);

    // Update user's LinkedIn connection in database
    await userService.updateLinkedInConnection(
      stateData.clerkId,
      true,
      accessToken,
      profile.id
    );

    // Redirect to frontend with success
    return res.redirect(`${frontendUrl}/dashboard?linkedin=connected`);
  } catch (e) {
    console.error('Error handling LinkedIn callback:', e);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    return res.redirect(`${frontendUrl}/dashboard?linkedin=error`);
  }
});

/**
 * Disconnect LinkedIn account
 */
router.post('/disconnect', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Update user's LinkedIn connection status
    await userService.updateLinkedInConnection(req.userId, false);

    res.json({
      message: 'LinkedIn account disconnected successfully'
    });
  } catch (error) {
    console.error('Error disconnecting LinkedIn:', error);
    res.status(500).json({ error: 'Failed to disconnect LinkedIn account' });
  }
});

/**
 * Get LinkedIn connection status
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
      connected: user.linkedinConnected,
      linkedinId: user.linkedinId
    });
  } catch (error) {
    console.error('Error fetching LinkedIn status:', error);
    res.status(500).json({ error: 'Failed to fetch LinkedIn connection status' });
  }
});

/**
 * Test LinkedIn API connection (for debugging)
 */
router.get('/test', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const user = await userService.getUserWithTokens(req.userId);
    
    if (!user || !user.linkedinConnected || !user.linkedinToken) {
      return res.status(400).json({ error: 'LinkedIn not connected' });
    }

    // Test API call
    const profile = await linkedinService.getUserProfile(user.linkedinToken);
    
    res.json({
      message: 'LinkedIn API connection successful',
      id: profile.id,
      name: `${profile.firstName?.localized?.en_US || ''} ${profile.lastName?.localized?.en_US || ''}`.trim(),
      headline: profile.headline
    });
  } catch (error) {
    console.error('Error testing LinkedIn API:', error);
    res.status(500).json({ error: 'LinkedIn API test failed' });
  }
});

/**
 * Fetch LinkedIn data for the authenticated user
 */
router.post('/fetch-data', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const user = await userService.getUserWithTokens(req.userId);
    
    if (!user || !user.linkedinConnected || !user.linkedinToken) {
      return res.status(400).json({ error: 'LinkedIn not connected' });
    }

    // Process LinkedIn data
    const linkedinData = await linkedinService.processLinkedInData(user.linkedinToken);
    
    res.json({
      message: 'LinkedIn data fetched successfully',
      data: {
        name: linkedinData.name,
        headline: linkedinData.headline,
        location: linkedinData.location,
        experience: linkedinData.experience.length,
        education: linkedinData.education.length,
        skills: linkedinData.skills.length
      }
    });
  } catch (error) {
    console.error('Error fetching LinkedIn data:', error);
    res.status(500).json({ error: 'Failed to fetch LinkedIn data' });
  }
});

/**
 * Get user's LinkedIn profile data
 */
router.get('/profile', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const user = await userService.getUserWithTokens(req.userId);
    
    if (!user || !user.linkedinConnected || !user.linkedinToken) {
      return res.status(400).json({ error: 'LinkedIn not connected' });
    }

    const profile = await linkedinService.getUserProfile(user.linkedinToken);
    
    res.json({
      profile: {
        id: profile.id,
        name: `${profile.firstName?.localized?.en_US || ''} ${profile.lastName?.localized?.en_US || ''}`.trim(),
        headline: profile.headline,
        summary: profile.summary,
        location: profile.location?.name,
        industry: profile.industry
      }
    });
  } catch (error) {
    console.error('Error fetching LinkedIn profile:', error);
    res.status(500).json({ error: 'Failed to fetch LinkedIn profile' });
  }
});

export default router;
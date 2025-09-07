import express from 'express';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth';
import dataProcessingService from '../services/dataProcessingService';

const router = express.Router();

/**
 * Fetch and process all connected account data
 */
router.post('/fetch', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const results = await dataProcessingService.refreshAllData(req.userId);
    
    res.json({
      message: 'Data fetch completed',
      results
    });
  } catch (error) {
    console.error('Error fetching data:', error);
    res.status(500).json({ error: 'Failed to fetch account data' });
  }
});

/**
 * Get processed profile data
 */
router.get('/profile', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const profileData = await dataProcessingService.getProfileData(req.userId);
    
    if (!profileData) {
      return res.status(404).json({ error: 'No profile data found' });
    }

    res.json(profileData);
  } catch (error) {
    console.error('Error fetching profile data:', error);
    res.status(500).json({ error: 'Failed to fetch profile data' });
  }
});

/**
 * Get data summary for dashboard
 */
router.get('/summary', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const summary = await dataProcessingService.getDataSummary(req.userId);
    
    res.json(summary);
  } catch (error) {
    console.error('Error fetching data summary:', error);
    res.status(500).json({ error: 'Failed to fetch data summary' });
  }
});

/**
 * Check data completeness for resume generation
 */
router.get('/completeness', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const completeness = await dataProcessingService.checkDataCompleteness(req.userId);
    
    res.json(completeness);
  } catch (error) {
    console.error('Error checking data completeness:', error);
    res.status(500).json({ error: 'Failed to check data completeness' });
  }
});

/**
 * Process GitHub data specifically
 */
router.post('/github/process', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const result = await dataProcessingService.processGitHubDataForUser(req.userId);
    
    res.json(result);
  } catch (error) {
    console.error('Error processing GitHub data:', error);
    res.status(500).json({ error: 'Failed to process GitHub data' });
  }
});

/**
 * Process LinkedIn data specifically
 */
router.post('/linkedin/process', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const result = await dataProcessingService.processLinkedInDataForUser(req.userId);
    
    res.json(result);
  } catch (error) {
    console.error('Error processing LinkedIn data:', error);
    res.status(500).json({ error: 'Failed to process LinkedIn data' });
  }
});

/**
 * Manually upsert LinkedIn-like profile data
 * Allows user to submit experience, education, skills, headline, summary, etc.
 */
router.post('/linkedin/manual', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { linkedin } = req.body;
    if (!linkedin || typeof linkedin !== 'object') {
      return res.status(400).json({ error: 'linkedin object is required in body' });
    }

    // Basic normalization
    const payload = {
      id: linkedin.id,
      name: linkedin.name,
      firstName: linkedin.firstName,
      lastName: linkedin.lastName,
      email: linkedin.email,
      headline: linkedin.headline,
      summary: linkedin.summary,
      location: linkedin.location,
      experience: Array.isArray(linkedin.experience) ? linkedin.experience : [],
      education: Array.isArray(linkedin.education) ? linkedin.education : [],
      skills: Array.isArray(linkedin.skills) ? linkedin.skills : []
    };

    const updated = await dataProcessingService.saveProfileData(req.userId, undefined, payload);

    res.json({
      message: 'LinkedIn data saved successfully',
      data: updated
    });
  } catch (error) {
    console.error('Error saving manual LinkedIn data:', error);
    res.status(500).json({ error: 'Failed to save LinkedIn data' });
  }
});

export default router;
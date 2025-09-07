import express from 'express';
import { clerkClient } from '@clerk/express';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth';
import userService from '../services/userService';

const router = express.Router();

// Get current user info
router.get('/user', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Create or update user in our database
    const dbUser = await userService.createOrUpdateUser(req.userId);
    
    // Get fresh data from Clerk
    const clerkUser = await clerkClient.users.getUser(req.userId);
    
    res.json({
      id: clerkUser.id,
      email: clerkUser.emailAddresses[0]?.emailAddress,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      imageUrl: clerkUser.imageUrl,
      createdAt: clerkUser.createdAt,
      connections: {
        githubConnected: dbUser.githubConnected,
        linkedinConnected: dbUser.linkedinConnected,
        githubUsername: dbUser.githubUsername,
        linkedinId: dbUser.linkedinId
      }
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user information' });
  }
});

// Verify token endpoint
router.post('/verify', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ error: 'Token is required' });
    }

    const jwt = require('jsonwebtoken');
    const payload = jwt.verify(token, process.env.CLERK_SECRET_KEY!);
    
    if (!payload) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    res.json({ 
      valid: true, 
      userId: payload.sub,
      exp: payload.exp 
    });
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(401).json({ error: 'Token verification failed' });
  }
});

// Health check for auth service
router.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    service: 'Authentication',
    timestamp: new Date().toISOString()
  });
});

// Get user connection status
router.get('/connections', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const connectionStatus = await userService.getConnectionStatus(req.userId);
    
    if (!connectionStatus) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(connectionStatus);
  } catch (error) {
    console.error('Error fetching connection status:', error);
    res.status(500).json({ error: 'Failed to fetch connection status' });
  }
});

// Update user profile
router.put('/profile', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // For now, we'll just sync with Clerk data
    // In the future, we might allow users to update additional profile fields
    const user = await userService.createOrUpdateUser(req.userId);
    
    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user.clerkId,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        connections: {
          githubConnected: user.githubConnected,
          linkedinConnected: user.linkedinConnected
        }
      }
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Get user statistics (admin endpoint)
router.get('/stats', async (req, res) => {
  try {
    const stats = await userService.getUserStats();
    res.json(stats);
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ error: 'Failed to fetch user statistics' });
  }
});

export default router;
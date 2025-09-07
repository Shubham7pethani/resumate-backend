import request from 'supertest';
import app from '../../index';
import User from '../../models/User';
import { clerkClient } from '@clerk/express';

// Mock Clerk
jest.mock('@clerk/express', () => ({
  clerkClient: {
    users: {
      getUser: jest.fn()
    },
    verifyToken: jest.fn()
  }
}));

const mockClerkClient = clerkClient as jest.Mocked<typeof clerkClient>;

describe('Auth Routes', () => {
  const mockUser = {
    id: 'clerk_123',
    emailAddresses: [{ emailAddress: 'test@example.com' }],
    firstName: 'John',
    lastName: 'Doe',
    imageUrl: 'https://example.com/image.jpg',
    createdAt: new Date().toISOString()
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/auth/user', () => {
    it('should return user info when authenticated', async () => {
      // Mock token verification
      mockClerkClient.verifyToken.mockResolvedValue({ sub: 'clerk_123' } as any);
      mockClerkClient.users.getUser.mockResolvedValue(mockUser as any);

      // Create user in database
      await User.create({
        clerkId: 'clerk_123',
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe'
      });

      const response = await request(app)
        .get('/api/auth/user')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(response.body).toMatchObject({
        id: 'clerk_123',
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe'
      });
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .get('/api/auth/user')
        .expect(401);

      expect(response.body).toHaveProperty('error', 'No token provided');
    });

    it('should return 401 when token is invalid', async () => {
      mockClerkClient.verifyToken.mockRejectedValue(new Error('Invalid token'));

      const response = await request(app)
        .get('/api/auth/user')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Authentication failed');
    });
  });

  describe('POST /api/auth/verify', () => {
    it('should verify valid token', async () => {
      mockClerkClient.verifyToken.mockResolvedValue({
        sub: 'clerk_123',
        exp: Math.floor(Date.now() / 1000) + 3600
      } as any);

      const response = await request(app)
        .post('/api/auth/verify')
        .send({ token: 'valid-token' })
        .expect(200);

      expect(response.body).toMatchObject({
        valid: true,
        userId: 'clerk_123'
      });
    });

    it('should reject invalid token', async () => {
      mockClerkClient.verifyToken.mockRejectedValue(new Error('Invalid token'));

      const response = await request(app)
        .post('/api/auth/verify')
        .send({ token: 'invalid-token' })
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Token verification failed');
    });

    it('should return 400 when token is missing', async () => {
      const response = await request(app)
        .post('/api/auth/verify')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Token is required');
    });
  });

  describe('GET /api/auth/connections', () => {
    it('should return connection status for authenticated user', async () => {
      // Mock authentication
      mockClerkClient.verifyToken.mockResolvedValue({ sub: 'clerk_123' } as any);

      // Create user with connections
      await User.create({
        clerkId: 'clerk_123',
        email: 'test@example.com',
        githubConnected: true,
        linkedinConnected: false,
        githubUsername: 'testuser'
      });

      const response = await request(app)
        .get('/api/auth/connections')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(response.body).toMatchObject({
        githubConnected: true,
        linkedinConnected: false,
        githubUsername: 'testuser'
      });
    });
  });

  describe('GET /api/auth/stats', () => {
    it('should return user statistics', async () => {
      // Create test users
      await User.create([
        {
          clerkId: 'user1',
          email: 'user1@example.com',
          githubConnected: true,
          linkedinConnected: true
        },
        {
          clerkId: 'user2',
          email: 'user2@example.com',
          githubConnected: true,
          linkedinConnected: false
        },
        {
          clerkId: 'user3',
          email: 'user3@example.com',
          githubConnected: false,
          linkedinConnected: true
        }
      ]);

      const response = await request(app)
        .get('/api/auth/stats')
        .expect(200);

      expect(response.body).toMatchObject({
        totalUsers: 3,
        githubConnected: 2,
        linkedinConnected: 2,
        bothConnected: 1
      });
    });
  });
});
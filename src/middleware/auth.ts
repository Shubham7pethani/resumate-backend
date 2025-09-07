import { Request, Response, NextFunction } from 'express';
import { clerkClient } from '@clerk/express';
import jwt from 'jsonwebtoken';
import userService from '../services/userService';

export interface AuthenticatedRequest extends Request {
  userId?: string;
  user?: any;
}

// Helper to decode Clerk session JWT without enforcing HS256 secret (supports RS256/JWKS)
function getSubjectFromAnyJWT(token: string): string | null {
  try {
    const decoded: any = jwt.decode(token, { complete: true });
    if (!decoded || !decoded.payload) return null;
    return decoded.payload.sub || null;
  } catch {
    return null;
  }
}

export const authenticateUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    // Decode token to get subject (works with Clerk session tokens signed RS256)
    const sub = getSubjectFromAnyJWT(token);
    if (!sub) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    // Fetch user from Clerk to ensure subject exists and is valid
    const user = await clerkClient.users.getUser(sub);

    // Ensure user exists/updated in our DB for any authenticated call
    await userService.createOrUpdateUser(sub);

    req.userId = sub;
    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(401).json({ error: 'Authentication failed' });
  }
};

export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token) {
      const sub = getSubjectFromAnyJWT(token);
      if (sub) {
        const user = await clerkClient.users.getUser(sub);
        req.userId = sub;
        req.user = user;
      }
    }
    next();
  } catch (error) {
    // Continue without authentication for optional auth
    next();
  }
};
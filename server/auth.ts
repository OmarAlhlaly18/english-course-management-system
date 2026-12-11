import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'ecms-dev-secret-key-2026';

export type UserRole = 'Admin' | 'Instructor' | 'Student';

export interface AuthUser {
  UserID: number;
  Name: string;
  Email: string;
  Role: UserRole;
  IsActive: number;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { userId: user.UserID, role: user.Role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function authenticate(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: number; role: UserRole };
    const user = db
      .prepare('SELECT UserID, Name, Email, Role, IsActive FROM Users WHERE UserID = ?')
      .get(payload.userId) as AuthUser | undefined;

    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    if (!user.IsActive) {
      res.status(403).json({ error: 'This account has been deactivated. Contact an administrator.' });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.Role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

export function createNotification(userId: number, message: string): void {
  db.prepare(
    "INSERT INTO Notifications (UserID, Message, Date, Status) VALUES (?, ?, datetime('now'), 'Unread')"
  ).run(userId, message);
}

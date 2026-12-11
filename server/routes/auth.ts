import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import {
  authenticate,
  createNotification,
  signToken,
  type AuthedRequest,
  type AuthUser,
  type UserRole,
} from '../auth.js';

const router = Router();

// F01: Student Registration
router.post('/register', (req, res) => {
  const { name, email, password } = req.body as {
    name?: string;
    email?: string;
    password?: string;
  };

  if (!name?.trim() || !email?.trim() || !password) {
    res.status(400).json({ error: 'Name, email, and password are required.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db
    .prepare('SELECT UserID FROM Users WHERE LOWER(Email) = ?')
    .get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO Users (Name, Email, Password, Role, IsActive) VALUES (?, ?, ?, ?, 1)')
    .run(name.trim(), normalizedEmail, hash, 'Student');

  const user = db
    .prepare('SELECT UserID, Name, Email, Role, IsActive FROM Users WHERE UserID = ?')
    .get(Number(result.lastInsertRowid)) as unknown as AuthUser;

  createNotification(
    user.UserID,
    `Welcome to the English Course Management System, ${user.Name}! Browse courses to begin your learning journey.`
  );

  const token = signToken(user);
  res.status(201).json({ token, user });
});

// F02: User Login
router.post('/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const row = db
    .prepare('SELECT UserID, Name, Email, Password, Role, IsActive FROM Users WHERE LOWER(Email) = ?')
    .get(email.trim().toLowerCase()) as (AuthUser & { Password: string }) | undefined;

  if (!row || !bcrypt.compareSync(password, row.Password)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (!row.IsActive) {
    res.status(403).json({ error: 'Your account is deactivated. Please contact an administrator.' });
    return;
  }

  const user: AuthUser = {
    UserID: row.UserID,
    Name: row.Name,
    Email: row.Email,
    Role: row.Role,
    IsActive: row.IsActive,
  };
  const token = signToken(user);
  res.json({ token, user });
});

// F02: One-click Demo Login for Admin, Instructor, Student
router.post('/demo', (req, res) => {
  const { role } = req.body as { role?: UserRole };
  if (!role || !['Admin', 'Instructor', 'Student'].includes(role)) {
    res.status(400).json({ error: 'Valid role (Admin, Instructor, Student) is required.' });
    return;
  }

  const user = db
    .prepare(
      'SELECT UserID, Name, Email, Role, IsActive FROM Users WHERE Role = ? AND IsActive = 1 ORDER BY UserID ASC LIMIT 1'
    )
    .get(role) as AuthUser | undefined;

  if (!user) {
    res.status(404).json({ error: `No active demo account found for ${role}.` });
    return;
  }

  const token = signToken(user);
  res.json({ token, user });
});

router.get('/me', authenticate, (req: AuthedRequest, res) => {
  const unread = db
    .prepare("SELECT COUNT(*) AS count FROM Notifications WHERE UserID = ? AND Status = 'Unread'")
    .get(req.user!.UserID) as { count: number };
  res.json({ user: req.user, unreadNotifications: unread.count });
});

export default router;

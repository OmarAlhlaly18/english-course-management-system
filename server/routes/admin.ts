import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { authenticate, requireRole, type AuthedRequest, type UserRole } from '../auth.js';

const router = Router();
router.use(authenticate, requireRole('Admin'));

// Admin Dashboard & Reports Stats
router.get('/stats', (_req, res) => {
  const counts = {
    totalUsers: (db.prepare('SELECT COUNT(*) AS c FROM Users').get() as { c: number }).c,
    activeUsers: (db.prepare('SELECT COUNT(*) AS c FROM Users WHERE IsActive = 1').get() as { c: number }).c,
    students: (db.prepare("SELECT COUNT(*) AS c FROM Users WHERE Role = 'Student'").get() as { c: number }).c,
    instructors: (db.prepare("SELECT COUNT(*) AS c FROM Users WHERE Role = 'Instructor'").get() as { c: number }).c,
    admins: (db.prepare("SELECT COUNT(*) AS c FROM Users WHERE Role = 'Admin'").get() as { c: number }).c,
    totalCourses: (db.prepare('SELECT COUNT(*) AS c FROM Courses').get() as { c: number }).c,
    totalLevels: (db.prepare('SELECT COUNT(*) AS c FROM Levels').get() as { c: number }).c,
    totalEnrollments: (db.prepare('SELECT COUNT(*) AS c FROM Enrollments').get() as { c: number }).c,
    totalLessons: (db.prepare('SELECT COUNT(*) AS c FROM Lessons').get() as { c: number }).c,
    totalSubmissions: (db.prepare('SELECT COUNT(*) AS c FROM Submissions').get() as { c: number }).c,
  };

  const avgGradeRow = db
    .prepare('SELECT ROUND(AVG((Marks * 100.0) / MaxMarks), 1) AS avgPct FROM Grades WHERE MaxMarks > 0')
    .get() as { avgPct: number | null };

  const enrollmentsByLevel = db
    .prepare(`
      SELECT l.LevelID, l.LevelName,
             COUNT(DISTINCT c.CourseID) AS courseCount,
             COUNT(e.EnrollmentID) AS enrollmentCount
      FROM Levels l
      LEFT JOIN Courses c ON c.LevelID = l.LevelID
      LEFT JOIN Enrollments e ON e.CourseID = c.CourseID
      GROUP BY l.LevelID
      ORDER BY l.SortOrder ASC, l.LevelID ASC
    `)
    .all();

  const coursePerformance = db
    .prepare(`
      SELECT c.CourseID, c.CourseName, l.LevelName, u.Name AS InstructorName,
             COUNT(DISTINCT e.EnrollmentID) AS enrolledStudents,
             COUNT(DISTINCT les.LessonID) AS lessonCount,
             ROUND(AVG(CASE WHEN g.MaxMarks > 0 THEN (g.Marks * 100.0) / g.MaxMarks END), 1) AS avgScore
      FROM Courses c
      JOIN Levels l ON l.LevelID = c.LevelID
      JOIN Users u ON u.UserID = c.InstructorID
      LEFT JOIN Enrollments e ON e.CourseID = c.CourseID
      LEFT JOIN Lessons les ON les.CourseID = c.CourseID
      LEFT JOIN Grades g ON g.CourseID = c.CourseID
      GROUP BY c.CourseID
      ORDER BY enrolledStudents DESC, c.CourseID ASC
    `)
    .all();

  const attendanceSummary = db
    .prepare(`
      SELECT Status, COUNT(*) AS count
      FROM Attendance
      GROUP BY Status
    `)
    .all();

  const recentEnrollments = db
    .prepare(`
      SELECT e.EnrollmentID, e.EnrollmentDate, u.Name AS StudentName, u.Email AS StudentEmail,
             c.CourseName, l.LevelName
      FROM Enrollments e
      JOIN Users u ON u.UserID = e.StudentID
      JOIN Courses c ON c.CourseID = e.CourseID
      JOIN Levels l ON l.LevelID = c.LevelID
      ORDER BY e.EnrollmentDate DESC, e.EnrollmentID DESC
      LIMIT 8
    `)
    .all();

  res.json({
    counts,
    averageGradePct: avgGradeRow.avgPct ?? 0,
    enrollmentsByLevel,
    coursePerformance,
    attendanceSummary,
    recentEnrollments,
  });
});

// F03: User Management
router.get('/users', (req, res) => {
  const { role, status, q } = req.query as { role?: string; status?: string; q?: string };
  let sql = 'SELECT UserID, Name, Email, Role, IsActive, CreatedAt FROM Users WHERE 1=1';
  const params: Array<string | number> = [];

  if (role && ['Admin', 'Instructor', 'Student'].includes(role)) {
    sql += ' AND Role = ?';
    params.push(role);
  }
  if (status === 'active') {
    sql += ' AND IsActive = 1';
  } else if (status === 'inactive') {
    sql += ' AND IsActive = 0';
  }
  if (q && q.trim()) {
    sql += ' AND (LOWER(Name) LIKE ? OR LOWER(Email) LIKE ?)';
    const pattern = `%${q.trim().toLowerCase()}%`;
    params.push(pattern, pattern);
  }
  sql += ' ORDER BY UserID ASC';

  const users = db.prepare(sql).all(...params);
  res.json({ users });
});

router.get('/users/:id', (req, res) => {
  const user = db
    .prepare('SELECT UserID, Name, Email, Role, IsActive, CreatedAt FROM Users WHERE UserID = ?')
    .get(Number(req.params.id));
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user });
});

router.post('/users', (req, res) => {
  const { name, email, password, role, isActive } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    role?: UserRole;
    isActive?: boolean;
  };

  if (!name?.trim() || !email?.trim() || !password || !role) {
    res.status(400).json({ error: 'Name, email, password, and role are required.' });
    return;
  }
  if (!['Admin', 'Instructor', 'Student'].includes(role)) {
    res.status(400).json({ error: 'Invalid role.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const exists = db.prepare('SELECT UserID FROM Users WHERE LOWER(Email) = ?').get(normalizedEmail);
  if (exists) {
    res.status(409).json({ error: 'A user with this email already exists.' });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO Users (Name, Email, Password, Role, IsActive) VALUES (?, ?, ?, ?, ?)')
    .run(name.trim(), normalizedEmail, hash, role, isActive === false ? 0 : 1);

  const user = db
    .prepare('SELECT UserID, Name, Email, Role, IsActive, CreatedAt FROM Users WHERE UserID = ?')
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ user });
});

router.put('/users/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT UserID, Role FROM Users WHERE UserID = ?').get(id) as
    | { UserID: number; Role: UserRole }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const { name, email, role, password, isActive } = req.body as {
    name?: string;
    email?: string;
    role?: UserRole;
    password?: string;
    isActive?: boolean;
  };

  if (!name?.trim() || !email?.trim() || !role) {
    res.status(400).json({ error: 'Name, email, and role are required.' });
    return;
  }
  if (id === req.user!.UserID && isActive === false) {
    res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailTaken = db
    .prepare('SELECT UserID FROM Users WHERE LOWER(Email) = ? AND UserID != ?')
    .get(normalizedEmail, id);
  if (emailTaken) {
    res.status(409).json({ error: 'Another account already uses this email.' });
    return;
  }

  if (password && password.trim().length > 0) {
    const hash = bcrypt.hashSync(password, 10);
    db.prepare(
      'UPDATE Users SET Name = ?, Email = ?, Role = ?, Password = ?, IsActive = ? WHERE UserID = ?'
    ).run(name.trim(), normalizedEmail, role, hash, isActive === false ? 0 : 1, id);
  } else {
    db.prepare('UPDATE Users SET Name = ?, Email = ?, Role = ?, IsActive = ? WHERE UserID = ?').run(
      name.trim(),
      normalizedEmail,
      role,
      isActive === false ? 0 : 1,
      id
    );
  }

  const user = db
    .prepare('SELECT UserID, Name, Email, Role, IsActive, CreatedAt FROM Users WHERE UserID = ?')
    .get(id);
  res.json({ user });
});

router.patch('/users/:id/toggle-active', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (id === req.user!.UserID) {
    res.status(400).json({ error: 'You cannot deactivate your own account.' });
    return;
  }
  const existing = db.prepare('SELECT UserID, IsActive FROM Users WHERE UserID = ?').get(id) as
    | { UserID: number; IsActive: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const nextActive = existing.IsActive ? 0 : 1;
  db.prepare('UPDATE Users SET IsActive = ? WHERE UserID = ?').run(nextActive, id);
  const user = db
    .prepare('SELECT UserID, Name, Email, Role, IsActive, CreatedAt FROM Users WHERE UserID = ?')
    .get(id);
  res.json({ user });
});

// F06: Level Management
router.get('/levels', (_req, res) => {
  const levels = db
    .prepare(`
      SELECT l.LevelID, l.LevelName, l.Description, l.SortOrder,
             COUNT(c.CourseID) AS CourseCount
      FROM Levels l
      LEFT JOIN Courses c ON c.LevelID = l.LevelID
      GROUP BY l.LevelID
      ORDER BY l.SortOrder ASC, l.LevelID ASC
    `)
    .all();
  res.json({ levels });
});

router.post('/levels', (req, res) => {
  const { levelName, description, sortOrder } = req.body as {
    levelName?: string;
    description?: string;
    sortOrder?: number;
  };
  if (!levelName?.trim()) {
    res.status(400).json({ error: 'Level name is required.' });
    return;
  }
  const duplicate = db
    .prepare('SELECT LevelID FROM Levels WHERE LOWER(LevelName) = ?')
    .get(levelName.trim().toLowerCase());
  if (duplicate) {
    res.status(409).json({ error: 'A level with this name already exists.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO Levels (LevelName, Description, SortOrder) VALUES (?, ?, ?)')
    .run(levelName.trim(), description?.trim() ?? '', Number(sortOrder) || 1);
  const level = db.prepare('SELECT * FROM Levels WHERE LevelID = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ level });
});

router.put('/levels/:id', (req, res) => {
  const id = Number(req.params.id);
  const { levelName, description, sortOrder } = req.body as {
    levelName?: string;
    description?: string;
    sortOrder?: number;
  };
  if (!levelName?.trim()) {
    res.status(400).json({ error: 'Level name is required.' });
    return;
  }
  const existing = db.prepare('SELECT LevelID FROM Levels WHERE LevelID = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Level not found.' });
    return;
  }
  db.prepare('UPDATE Levels SET LevelName = ?, Description = ?, SortOrder = ? WHERE LevelID = ?').run(
    levelName.trim(),
    description?.trim() ?? '',
    Number(sortOrder) || 1,
    id
  );
  const level = db.prepare('SELECT * FROM Levels WHERE LevelID = ?').get(id);
  res.json({ level });
});

router.delete('/levels/:id', (req, res) => {
  const id = Number(req.params.id);
  const inUse = db.prepare('SELECT COUNT(*) AS c FROM Courses WHERE LevelID = ?').get(id) as { c: number };
  if (inUse.c > 0) {
    res.status(400).json({
      error: `Cannot delete level because ${inUse.c} course(s) are assigned to it. Reassign those courses first.`,
    });
    return;
  }
  const info = db.prepare('DELETE FROM Levels WHERE LevelID = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Level not found.' });
    return;
  }
  res.json({ success: true });
});

// F04: Course Management
router.get('/courses', (_req, res) => {
  const courses = db
    .prepare(`
      SELECT c.CourseID, c.CourseName, c.Description, c.LevelID, c.InstructorID, c.CreatedAt,
             l.LevelName, u.Name AS InstructorName, u.Email AS InstructorEmail,
             COUNT(DISTINCT e.EnrollmentID) AS EnrolledCount,
             COUNT(DISTINCT les.LessonID) AS LessonCount
      FROM Courses c
      JOIN Levels l ON l.LevelID = c.LevelID
      JOIN Users u ON u.UserID = c.InstructorID
      LEFT JOIN Enrollments e ON e.CourseID = c.CourseID
      LEFT JOIN Lessons les ON les.CourseID = c.CourseID
      GROUP BY c.CourseID
      ORDER BY l.SortOrder ASC, c.CourseID ASC
    `)
    .all();
  res.json({ courses });
});

router.get('/courses/:id', (req, res) => {
  const course = db
    .prepare(`
      SELECT c.*, l.LevelName, u.Name AS InstructorName
      FROM Courses c
      JOIN Levels l ON l.LevelID = c.LevelID
      JOIN Users u ON u.UserID = c.InstructorID
      WHERE c.CourseID = ?
    `)
    .get(Number(req.params.id));
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  res.json({ course });
});

router.post('/courses', (req, res) => {
  const { courseName, description, levelId, instructorId } = req.body as {
    courseName?: string;
    description?: string;
    levelId?: number;
    instructorId?: number;
  };
  if (!courseName?.trim() || !levelId || !instructorId) {
    res.status(400).json({ error: 'Course name, level, and instructor are required.' });
    return;
  }
  const level = db.prepare('SELECT LevelID FROM Levels WHERE LevelID = ?').get(Number(levelId));
  if (!level) {
    res.status(400).json({ error: 'Selected level does not exist.' });
    return;
  }
  const instructor = db
    .prepare("SELECT UserID FROM Users WHERE UserID = ? AND Role = 'Instructor'")
    .get(Number(instructorId));
  if (!instructor) {
    res.status(400).json({ error: 'Selected user is not a valid instructor.' });
    return;
  }

  const result = db
    .prepare('INSERT INTO Courses (CourseName, Description, LevelID, InstructorID) VALUES (?, ?, ?, ?)')
    .run(courseName.trim(), description?.trim() ?? '', Number(levelId), Number(instructorId));

  const course = db.prepare('SELECT * FROM Courses WHERE CourseID = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ course });
});

router.put('/courses/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT CourseID FROM Courses WHERE CourseID = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const { courseName, description, levelId, instructorId } = req.body as {
    courseName?: string;
    description?: string;
    levelId?: number;
    instructorId?: number;
  };
  if (!courseName?.trim() || !levelId || !instructorId) {
    res.status(400).json({ error: 'Course name, level, and instructor are required.' });
    return;
  }

  db.prepare(
    'UPDATE Courses SET CourseName = ?, Description = ?, LevelID = ?, InstructorID = ? WHERE CourseID = ?'
  ).run(courseName.trim(), description?.trim() ?? '', Number(levelId), Number(instructorId), id);

  const course = db.prepare('SELECT * FROM Courses WHERE CourseID = ?').get(id);
  res.json({ course });
});

router.delete('/courses/:id', (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM Courses WHERE CourseID = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  res.json({ success: true });
});

export default router;

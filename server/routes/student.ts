import { Router } from 'express';
import { db } from '../db.js';
import { authenticate, createNotification, requireRole, type AuthedRequest } from '../auth.js';

const router = Router();
router.use(authenticate, requireRole('Student'));

function queryStudentCourseProgress(studentId: number) {
  const rows = db
    .prepare(`
      SELECT c.CourseID, c.CourseName, c.Description, l.LevelName, u.Name AS InstructorName,
             e.EnrollmentDate,
             (SELECT COUNT(*) FROM Lessons les WHERE les.CourseID = c.CourseID) AS totalLessons,
             (SELECT COUNT(*) FROM LessonCompletions lc
              JOIN Lessons les2 ON les2.LessonID = lc.LessonID
              WHERE lc.StudentID = ? AND les2.CourseID = c.CourseID) AS completedLessons,
             (SELECT COUNT(*) FROM Assignments a WHERE a.CourseID = c.CourseID) AS totalAssignments,
             (SELECT COUNT(*) FROM Submissions s
              JOIN Assignments a2 ON a2.AssignmentID = s.AssignmentID
              WHERE s.StudentID = ? AND a2.CourseID = c.CourseID) AS submittedAssignments,
             (SELECT COUNT(*) FROM Quizzes q WHERE q.CourseID = c.CourseID) AS totalQuizzes,
             (SELECT COUNT(DISTINCT qa.QuizID) FROM QuizAttempts qa
              JOIN Quizzes q2 ON q2.QuizID = qa.QuizID
              WHERE qa.StudentID = ? AND q2.CourseID = c.CourseID) AS completedQuizzes,
             (SELECT ROUND(AVG((g.Marks * 100.0) / g.MaxMarks), 1)
              FROM Grades g WHERE g.StudentID = ? AND g.CourseID = c.CourseID AND g.MaxMarks > 0) AS avgGrade,
             (SELECT COUNT(*) FROM Attendance att WHERE att.StudentID = ? AND att.CourseID = c.CourseID) AS totalSessions,
             (SELECT COUNT(*) FROM Attendance att WHERE att.StudentID = ? AND att.CourseID = c.CourseID AND att.Status IN ('Present', 'Late')) AS attendedSessions
      FROM Enrollments e
      JOIN Courses c ON c.CourseID = e.CourseID
      JOIN Levels l ON l.LevelID = c.LevelID
      JOIN Users u ON u.UserID = c.InstructorID
      WHERE e.StudentID = ?
      ORDER BY e.EnrollmentDate DESC, c.CourseID ASC
    `)
    .all(studentId, studentId, studentId, studentId, studentId, studentId, studentId) as Array<
      Record<string, unknown>
    >;

  return rows.map((row) => {
    const totalLessons = Number(row.totalLessons) || 0;
    const completedLessons = Number(row.completedLessons) || 0;
    const totalAssignments = Number(row.totalAssignments) || 0;
    const submittedAssignments = Number(row.submittedAssignments) || 0;
    const totalQuizzes = Number(row.totalQuizzes) || 0;
    const completedQuizzes = Number(row.completedQuizzes) || 0;
    const totalSessions = Number(row.totalSessions) || 0;
    const attendedSessions = Number(row.attendedSessions) || 0;

    const totalItems = totalLessons + totalAssignments + totalQuizzes;
    const completedItems = completedLessons + submittedAssignments + completedQuizzes;
    const overallPct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
    const lessonPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
    const attendancePct = totalSessions > 0 ? Math.round((attendedSessions / totalSessions) * 100) : 100;

    return {
      ...row,
      avgGrade: (row.avgGrade as number | null) ?? null,
      totalLessons,
      completedLessons,
      totalAssignments,
      submittedAssignments,
      totalQuizzes,
      completedQuizzes,
      totalSessions,
      attendedSessions,
      lessonPct,
      overallPct,
      attendancePct,
    };
  });
}

// Student Dashboard
router.get('/dashboard', (req: AuthedRequest, res) => {
  const studentId = req.user!.UserID;
  const courses = queryStudentCourseProgress(studentId);

  const upcomingAssignments = db
    .prepare(`
      SELECT a.AssignmentID, a.Title, a.DueDate, a.MaxMarks, c.CourseID, c.CourseName,
             s.Status AS SubmissionStatus, s.Grade
      FROM Assignments a
      JOIN Enrollments e ON e.CourseID = a.CourseID AND e.StudentID = ?
      JOIN Courses c ON c.CourseID = a.CourseID
      LEFT JOIN Submissions s ON s.AssignmentID = a.AssignmentID AND s.StudentID = ?
      ORDER BY a.DueDate ASC
      LIMIT 6
    `)
    .all(studentId, studentId);

  const recentGrades = db
    .prepare(`
      SELECT g.*, c.CourseName
      FROM Grades g
      JOIN Courses c ON c.CourseID = g.CourseID
      WHERE g.StudentID = ?
      ORDER BY g.GradedAt DESC, g.GradeID DESC
      LIMIT 5
    `)
    .all(studentId);

  const unread = db
    .prepare("SELECT COUNT(*) AS c FROM Notifications WHERE UserID = ? AND Status = 'Unread'")
    .get(studentId) as { c: number };

  const gradedValues = courses
    .map((c) => c.avgGrade as number | null)
    .filter((v): v is number => v !== null && v !== undefined);
  const overallAvgGrade =
    gradedValues.length > 0
      ? Math.round((gradedValues.reduce((a, b) => a + b, 0) / gradedValues.length) * 10) / 10
      : 0;

  const overallProgressPct =
    courses.length > 0
      ? Math.round(courses.reduce((sum, c) => sum + c.overallPct, 0) / courses.length)
      : 0;

  res.json({
    stats: {
      enrolledCourses: courses.length,
      overallProgressPct,
      overallAvgGrade,
      unreadNotifications: unread.c,
    },
    courses,
    upcomingAssignments,
    recentGrades,
  });
});

// F05: Browse Courses
router.get('/courses', (req: AuthedRequest, res) => {
  const studentId = req.user!.UserID;
  const courses = db
    .prepare(`
      SELECT c.CourseID, c.CourseName, c.Description, c.LevelID, l.LevelName, l.SortOrder,
             u.Name AS InstructorName,
             COUNT(DISTINCT les.LessonID) AS LessonCount,
             COUNT(DISTINCT eAll.EnrollmentID) AS EnrolledStudents,
             EXISTS(SELECT 1 FROM Enrollments eMe WHERE eMe.CourseID = c.CourseID AND eMe.StudentID = ?) AS IsEnrolled
      FROM Courses c
      JOIN Levels l ON l.LevelID = c.LevelID
      JOIN Users u ON u.UserID = c.InstructorID
      LEFT JOIN Lessons les ON les.CourseID = c.CourseID
      LEFT JOIN Enrollments eAll ON eAll.CourseID = c.CourseID
      GROUP BY c.CourseID
      ORDER BY l.SortOrder ASC, c.CourseID ASC
    `)
    .all(studentId);

  const levels = db.prepare('SELECT * FROM Levels ORDER BY SortOrder ASC').all();
  res.json({ courses, levels });
});

// F05: Enroll in a course
router.post('/courses/:id/enroll', (req: AuthedRequest, res) => {
  const courseId = Number(req.params.id);
  const studentId = req.user!.UserID;

  const course = db
    .prepare('SELECT CourseID, CourseName, InstructorID FROM Courses WHERE CourseID = ?')
    .get(courseId) as { CourseID: number; CourseName: string; InstructorID: number } | undefined;
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT EnrollmentID FROM Enrollments WHERE StudentID = ? AND CourseID = ?')
    .get(studentId, courseId);
  if (existing) {
    res.status(409).json({ error: 'You are already enrolled in this course.' });
    return;
  }

  db.prepare("INSERT INTO Enrollments (StudentID, CourseID, EnrollmentDate) VALUES (?, ?, date('now'))").run(
    studentId,
    courseId
  );

  createNotification(studentId, `You have successfully enrolled in "${course.CourseName}".`);
  createNotification(course.InstructorID, `${req.user!.Name} enrolled in "${course.CourseName}".`);

  res.status(201).json({ success: true });
});

router.delete('/courses/:id/enroll', (req: AuthedRequest, res) => {
  const courseId = Number(req.params.id);
  const info = db
    .prepare('DELETE FROM Enrollments WHERE StudentID = ? AND CourseID = ?')
    .run(req.user!.UserID, courseId);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Enrollment not found.' });
    return;
  }
  res.json({ success: true });
});

// Course Details with Lessons (F07 + F12)
router.get('/courses/:id', (req: AuthedRequest, res) => {
  const courseId = Number(req.params.id);
  const studentId = req.user!.UserID;

  const course = db
    .prepare(`
      SELECT c.*, l.LevelName, u.Name AS InstructorName, u.Email AS InstructorEmail,
             EXISTS(SELECT 1 FROM Enrollments e WHERE e.CourseID = c.CourseID AND e.StudentID = ?) AS IsEnrolled
      FROM Courses c
      JOIN Levels l ON l.LevelID = c.LevelID
      JOIN Users u ON u.UserID = c.InstructorID
      WHERE c.CourseID = ?
    `)
    .get(studentId, courseId) as (Record<string, unknown> & { IsEnrolled: number }) | undefined;

  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const lessons = db
    .prepare(`
      SELECT les.*,
             EXISTS(SELECT 1 FROM LessonCompletions lc WHERE lc.LessonID = les.LessonID AND lc.StudentID = ?) AS IsCompleted
      FROM Lessons les
      WHERE les.CourseID = ?
      ORDER BY les.OrderIndex ASC, les.LessonID ASC
    `)
    .all(studentId, courseId);

  const assignments = db
    .prepare(`
      SELECT a.*, s.SubmissionID, s.Status AS SubmissionStatus, s.Grade, s.Feedback
      FROM Assignments a
      LEFT JOIN Submissions s ON s.AssignmentID = a.AssignmentID AND s.StudentID = ?
      WHERE a.CourseID = ?
      ORDER BY a.DueDate ASC
    `)
    .all(studentId, courseId);

  const quizzes = db
    .prepare(`
      SELECT q.*,
             (SELECT COUNT(*) FROM QuizQuestions qq WHERE qq.QuizID = q.QuizID) AS QuestionCount,
             (SELECT MAX(qa.Score) FROM QuizAttempts qa WHERE qa.QuizID = q.QuizID AND qa.StudentID = ?) AS BestScore,
             (SELECT COUNT(*) FROM QuizAttempts qa WHERE qa.QuizID = q.QuizID AND qa.StudentID = ?) AS AttemptCount
      FROM Quizzes q
      WHERE q.CourseID = ?
      ORDER BY q.QuizID ASC
    `)
    .all(studentId, studentId, courseId);

  res.json({ course, lessons, assignments, quizzes });
});

// Toggle Lesson Complete (F12)
router.post('/lessons/:id/toggle-complete', (req: AuthedRequest, res) => {
  const lessonId = Number(req.params.id);
  const studentId = req.user!.UserID;

  const lesson = db.prepare('SELECT LessonID, CourseID FROM Lessons WHERE LessonID = ?').get(lessonId) as
    | { LessonID: number; CourseID: number }
    | undefined;
  if (!lesson) {
    res.status(404).json({ error: 'Lesson not found.' });
    return;
  }

  const enrolled = db
    .prepare('SELECT EnrollmentID FROM Enrollments WHERE StudentID = ? AND CourseID = ?')
    .get(studentId, lesson.CourseID);
  if (!enrolled) {
    res.status(403).json({ error: 'Enroll in the course to track lesson completion.' });
    return;
  }

  const existing = db
    .prepare('SELECT CompletionID FROM LessonCompletions WHERE StudentID = ? AND LessonID = ?')
    .get(studentId, lessonId) as { CompletionID: number } | undefined;

  if (existing) {
    db.prepare('DELETE FROM LessonCompletions WHERE CompletionID = ?').run(existing.CompletionID);
    res.json({ completed: false });
  } else {
    db.prepare('INSERT INTO LessonCompletions (StudentID, LessonID) VALUES (?, ?)').run(studentId, lessonId);
    res.json({ completed: true });
  }
});

// F08: Student Assignments & Submissions
router.get('/assignments', (req: AuthedRequest, res) => {
  const studentId = req.user!.UserID;
  const assignments = db
    .prepare(`
      SELECT a.*, c.CourseName, l.LevelName,
             s.SubmissionID, s.SubmissionDate, s.Status AS SubmissionStatus,
             s.Content AS SubmissionContent, s.Feedback, s.Grade
      FROM Assignments a
      JOIN Enrollments e ON e.CourseID = a.CourseID AND e.StudentID = ?
      JOIN Courses c ON c.CourseID = a.CourseID
      JOIN Levels l ON l.LevelID = c.LevelID
      LEFT JOIN Submissions s ON s.AssignmentID = a.AssignmentID AND s.StudentID = ?
      ORDER BY a.DueDate ASC, a.AssignmentID DESC
    `)
    .all(studentId, studentId);
  res.json({ assignments });
});

router.post('/assignments/:id/submit', (req: AuthedRequest, res) => {
  const assignmentId = Number(req.params.id);
  const studentId = req.user!.UserID;
  const { content } = req.body as { content?: string };

  if (!content?.trim()) {
    res.status(400).json({ error: 'Submission response cannot be empty.' });
    return;
  }

  const assignment = db
    .prepare(`
      SELECT a.AssignmentID, a.Title, a.CourseID, c.CourseName, c.InstructorID
      FROM Assignments a
      JOIN Courses c ON c.CourseID = a.CourseID
      WHERE a.AssignmentID = ?
    `)
    .get(assignmentId) as
    | { AssignmentID: number; Title: string; CourseID: number; CourseName: string; InstructorID: number }
    | undefined;

  if (!assignment) {
    res.status(404).json({ error: 'Assignment not found.' });
    return;
  }

  const enrolled = db
    .prepare('SELECT EnrollmentID FROM Enrollments WHERE StudentID = ? AND CourseID = ?')
    .get(studentId, assignment.CourseID);
  if (!enrolled) {
    res.status(403).json({ error: 'You are not enrolled in this course.' });
    return;
  }

  db.prepare(`
    INSERT INTO Submissions (AssignmentID, StudentID, SubmissionDate, Status, Content, Feedback, Grade)
    VALUES (?, ?, datetime('now'), 'Submitted', ?, '', NULL)
    ON CONFLICT (AssignmentID, StudentID)
    DO UPDATE SET SubmissionDate = datetime('now'), Status = 'Submitted', Content = excluded.Content
  `).run(assignmentId, studentId, content.trim());

  createNotification(
    assignment.InstructorID,
    `${req.user!.Name} submitted "${assignment.Title}" in ${assignment.CourseName}.`
  );

  res.status(201).json({ success: true });
});

// F09: Quizzes List & Take Quiz
router.get('/quizzes', (req: AuthedRequest, res) => {
  const studentId = req.user!.UserID;
  const quizzes = db
    .prepare(`
      SELECT q.*, c.CourseName, l.LevelName,
             (SELECT COUNT(*) FROM QuizQuestions qq WHERE qq.QuizID = q.QuizID) AS QuestionCount,
             (SELECT qa.Score FROM QuizAttempts qa WHERE qa.QuizID = q.QuizID AND qa.StudentID = ? ORDER BY qa.SubmittedAt DESC LIMIT 1) AS LastScore,
             (SELECT qa.SubmittedAt FROM QuizAttempts qa WHERE qa.QuizID = q.QuizID AND qa.StudentID = ? ORDER BY qa.SubmittedAt DESC LIMIT 1) AS LastSubmittedAt,
             (SELECT COUNT(*) FROM QuizAttempts qa WHERE qa.QuizID = q.QuizID AND qa.StudentID = ?) AS AttemptCount
      FROM Quizzes q
      JOIN Enrollments e ON e.CourseID = q.CourseID AND e.StudentID = ?
      JOIN Courses c ON c.CourseID = q.CourseID
      JOIN Levels l ON l.LevelID = c.LevelID
      ORDER BY q.QuizID ASC
    `)
    .all(studentId, studentId, studentId, studentId);
  res.json({ quizzes });
});

router.get('/quizzes/:id', (req: AuthedRequest, res) => {
  const quizId = Number(req.params.id);
  const studentId = req.user!.UserID;

  const quiz = db
    .prepare(`
      SELECT q.*, c.CourseName
      FROM Quizzes q
      JOIN Courses c ON c.CourseID = q.CourseID
      JOIN Enrollments e ON e.CourseID = c.CourseID AND e.StudentID = ?
      WHERE q.QuizID = ?
    `)
    .get(studentId, quizId) as Record<string, unknown> | undefined;

  if (!quiz) {
    res.status(404).json({ error: 'Quiz not found or you are not enrolled in its course.' });
    return;
  }

  const questions = db
    .prepare('SELECT QuestionID, QuizID, QuestionText, OptionsJson, Marks FROM QuizQuestions WHERE QuizID = ? ORDER BY QuestionID ASC')
    .all(quizId)
    .map((q) => {
      const row = q as Record<string, unknown>;
      return {
        QuestionID: row.QuestionID,
        QuizID: row.QuizID,
        QuestionText: row.QuestionText,
        Options: JSON.parse(String(row.OptionsJson || '[]')),
        Marks: row.Marks,
      };
    });

  const attempts = db
    .prepare('SELECT * FROM QuizAttempts WHERE QuizID = ? AND StudentID = ? ORDER BY SubmittedAt DESC')
    .all(quizId, studentId);

  res.json({ quiz, questions, attempts });
});

router.post('/quizzes/:id/submit', (req: AuthedRequest, res) => {
  const quizId = Number(req.params.id);
  const studentId = req.user!.UserID;
  const { answers } = req.body as { answers?: number[] };

  const quiz = db
    .prepare(`
      SELECT q.*, c.CourseName
      FROM Quizzes q
      JOIN Courses c ON c.CourseID = q.CourseID
      JOIN Enrollments e ON e.CourseID = c.CourseID AND e.StudentID = ?
      WHERE q.QuizID = ?
    `)
    .get(studentId, quizId) as
    | { QuizID: number; CourseID: number; QuizTitle: string; TotalMarks: number; CourseName: string }
    | undefined;

  if (!quiz) {
    res.status(404).json({ error: 'Quiz not found or not enrolled.' });
    return;
  }

  const questions = db
    .prepare('SELECT QuestionID, QuestionText, OptionsJson, CorrectIndex, Marks FROM QuizQuestions WHERE QuizID = ? ORDER BY QuestionID ASC')
    .all(quizId) as Array<{
      QuestionID: number;
      QuestionText: string;
      OptionsJson: string;
      CorrectIndex: number;
      Marks: number;
    }>;

  if (!Array.isArray(answers) || answers.length !== questions.length) {
    res.status(400).json({ error: 'Please answer all questions before submitting.' });
    return;
  }

  let score = 0;
  let maxScore = 0;
  const breakdown = questions.map((q, idx) => {
    const selected = Number(answers[idx]);
    const isCorrect = selected === q.CorrectIndex;
    if (isCorrect) score += q.Marks;
    maxScore += q.Marks;
    return {
      QuestionID: q.QuestionID,
      QuestionText: q.QuestionText,
      Options: JSON.parse(q.OptionsJson) as string[],
      SelectedIndex: selected,
      CorrectIndex: q.CorrectIndex,
      IsCorrect: isCorrect,
      EarnedMarks: isCorrect ? q.Marks : 0,
      MaxMarks: q.Marks,
    };
  });

  const totalMarks = maxScore || quiz.TotalMarks;

  db.prepare(
    'INSERT INTO QuizAttempts (QuizID, StudentID, Score, TotalMarks, AnswersJson) VALUES (?, ?, ?, ?, ?)'
  ).run(quizId, studentId, score, totalMarks, JSON.stringify(answers));

  // Record or update best/latest grade in Grades table
  const existingGrade = db
    .prepare(
      "SELECT GradeID FROM Grades WHERE StudentID = ? AND CourseID = ? AND AssessmentType = 'Quiz' AND AssessmentTitle = ?"
    )
    .get(studentId, quiz.CourseID, quiz.QuizTitle) as { GradeID: number } | undefined;

  if (existingGrade) {
    db.prepare("UPDATE Grades SET Marks = ?, MaxMarks = ?, GradedAt = datetime('now') WHERE GradeID = ?").run(
      score,
      totalMarks,
      existingGrade.GradeID
    );
  } else {
    db.prepare(
      "INSERT INTO Grades (StudentID, CourseID, AssessmentType, AssessmentTitle, Marks, MaxMarks) VALUES (?, ?, 'Quiz', ?, ?, ?)"
    ).run(studentId, quiz.CourseID, quiz.QuizTitle, score, totalMarks);
  }

  createNotification(
    studentId,
    `Quiz completed: "${quiz.QuizTitle}" in ${quiz.CourseName} — Score ${score}/${totalMarks}.`
  );

  res.status(201).json({
    score,
    totalMarks,
    percentage: totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0,
    breakdown,
  });
});

// F10: My Grades
router.get('/grades', (req: AuthedRequest, res) => {
  const studentId = req.user!.UserID;
  const grades = db
    .prepare(`
      SELECT g.*, c.CourseName, l.LevelName
      FROM Grades g
      JOIN Courses c ON c.CourseID = g.CourseID
      JOIN Levels l ON l.LevelID = c.LevelID
      WHERE g.StudentID = ?
      ORDER BY g.GradedAt DESC, g.GradeID DESC
    `)
    .all(studentId) as Array<{ Marks: number; MaxMarks: number; CourseID: number; CourseName: string }>;

  const totalEarned = grades.reduce((s, g) => s + g.Marks, 0);
  const totalPossible = grades.reduce((s, g) => s + g.MaxMarks, 0);
  const overallAvg = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 1000) / 10 : 0;

  const byCourseMap = new Map<number, { CourseID: number; CourseName: string; earned: number; possible: number; count: number }>();
  for (const g of grades) {
    const entry = byCourseMap.get(g.CourseID) ?? {
      CourseID: g.CourseID,
      CourseName: g.CourseName,
      earned: 0,
      possible: 0,
      count: 0,
    };
    entry.earned += g.Marks;
    entry.possible += g.MaxMarks;
    entry.count += 1;
    byCourseMap.set(g.CourseID, entry);
  }

  const courseSummaries = Array.from(byCourseMap.values()).map((c) => ({
    ...c,
    averagePct: c.possible > 0 ? Math.round((c.earned / c.possible) * 1000) / 10 : 0,
  }));

  res.json({ grades, overallAvg, courseSummaries });
});

// F12: Progress Tracking
router.get('/progress', (req: AuthedRequest, res) => {
  const studentId = req.user!.UserID;
  const courses = queryStudentCourseProgress(studentId);
  const attendanceRecords = db
    .prepare(`
      SELECT a.*, c.CourseName
      FROM Attendance a
      JOIN Courses c ON c.CourseID = a.CourseID
      WHERE a.StudentID = ?
      ORDER BY a.Date DESC
      LIMIT 20
    `)
    .all(studentId);

  res.json({ courses, attendanceRecords });
});

export default router;

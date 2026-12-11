import { Router } from 'express';
import { db } from '../db.js';
import { authenticate, createNotification, requireRole, type AuthedRequest } from '../auth.js';

const router = Router();
router.use(authenticate, requireRole('Instructor'));

function assertCourseOwner(courseId: number, instructorId: number): boolean {
  const row = db
    .prepare('SELECT CourseID FROM Courses WHERE CourseID = ? AND InstructorID = ?')
    .get(courseId, instructorId);
  return Boolean(row);
}

// Instructor Dashboard
router.get('/dashboard', (req: AuthedRequest, res) => {
  const instructorId = req.user!.UserID;

  const courses = db
    .prepare(`
      SELECT c.CourseID, c.CourseName, c.Description, l.LevelName,
             COUNT(DISTINCT e.EnrollmentID) AS EnrolledCount,
             COUNT(DISTINCT les.LessonID) AS LessonCount,
             COUNT(DISTINCT a.AssignmentID) AS AssignmentCount,
             COUNT(DISTINCT q.QuizID) AS QuizCount
      FROM Courses c
      JOIN Levels l ON l.LevelID = c.LevelID
      LEFT JOIN Enrollments e ON e.CourseID = c.CourseID
      LEFT JOIN Lessons les ON les.CourseID = c.CourseID
      LEFT JOIN Assignments a ON a.CourseID = c.CourseID
      LEFT JOIN Quizzes q ON q.CourseID = c.CourseID
      WHERE c.InstructorID = ?
      GROUP BY c.CourseID
      ORDER BY c.CourseID ASC
    `)
    .all(instructorId);

  const pendingSubmissions = db
    .prepare(`
      SELECT s.SubmissionID, s.SubmissionDate, s.Status, a.Title AS AssignmentTitle,
             c.CourseName, u.Name AS StudentName
      FROM Submissions s
      JOIN Assignments a ON a.AssignmentID = s.AssignmentID
      JOIN Courses c ON c.CourseID = a.CourseID
      JOIN Users u ON u.UserID = s.StudentID
      WHERE c.InstructorID = ? AND s.Status = 'Submitted'
      ORDER BY s.SubmissionDate DESC
    `)
    .all(instructorId);

  const uniqueStudents = db
    .prepare(`
      SELECT COUNT(DISTINCT e.StudentID) AS count
      FROM Enrollments e
      JOIN Courses c ON c.CourseID = e.CourseID
      WHERE c.InstructorID = ?
    `)
    .get(instructorId) as { count: number };

  const avgGrade = db
    .prepare(`
      SELECT ROUND(AVG((g.Marks * 100.0) / g.MaxMarks), 1) AS avgPct
      FROM Grades g
      JOIN Courses c ON c.CourseID = g.CourseID
      WHERE c.InstructorID = ? AND g.MaxMarks > 0
    `)
    .get(instructorId) as { avgPct: number | null };

  const courseAttendance = db
    .prepare(`
      SELECT c.CourseID, c.CourseName,
             SUM(CASE WHEN att.Status = 'Present' THEN 1 ELSE 0 END) AS presentCount,
             SUM(CASE WHEN att.Status = 'Late' THEN 1 ELSE 0 END) AS lateCount,
             SUM(CASE WHEN att.Status = 'Absent' THEN 1 ELSE 0 END) AS absentCount
      FROM Courses c
      LEFT JOIN Attendance att ON att.CourseID = c.CourseID
      WHERE c.InstructorID = ?
      GROUP BY c.CourseID
    `)
    .all(instructorId);

  res.json({
    courses,
    pendingSubmissions,
    stats: {
      courseCount: courses.length,
      studentCount: uniqueStudents.count,
      pendingReviews: pendingSubmissions.length,
      averageGradePct: avgGrade.avgPct ?? 0,
    },
    courseAttendance,
  });
});

// My Courses + Enrolled Student Progress (F12)
router.get('/courses', (req: AuthedRequest, res) => {
  const instructorId = req.user!.UserID;
  const courses = db
    .prepare(`
      SELECT c.CourseID, c.CourseName, c.Description, c.LevelID, l.LevelName,
             COUNT(DISTINCT e.EnrollmentID) AS EnrolledCount,
             COUNT(DISTINCT les.LessonID) AS LessonCount
      FROM Courses c
      JOIN Levels l ON l.LevelID = c.LevelID
      LEFT JOIN Enrollments e ON e.CourseID = c.CourseID
      LEFT JOIN Lessons les ON les.CourseID = c.CourseID
      WHERE c.InstructorID = ?
      GROUP BY c.CourseID
      ORDER BY c.CourseID ASC
    `)
    .all(instructorId) as Array<Record<string, unknown>>;

  const enriched = courses.map((course) => {
    const cid = Number(course.CourseID);
    const totalLessons = Number(course.LessonCount) || 0;
    const students = db
      .prepare(`
        SELECT u.UserID, u.Name, u.Email, e.EnrollmentDate,
               (SELECT COUNT(*) FROM LessonCompletions lc
                JOIN Lessons l2 ON l2.LessonID = lc.LessonID
                WHERE lc.StudentID = u.UserID AND l2.CourseID = ?) AS completedLessons,
               (SELECT ROUND(AVG((g.Marks * 100.0) / g.MaxMarks), 1)
                FROM Grades g WHERE g.StudentID = u.UserID AND g.CourseID = ? AND g.MaxMarks > 0) AS avgGrade,
               (SELECT COUNT(*) FROM Attendance a WHERE a.StudentID = u.UserID AND a.CourseID = ?) AS totalAttendance,
               (SELECT COUNT(*) FROM Attendance a WHERE a.StudentID = u.UserID AND a.CourseID = ? AND a.Status IN ('Present', 'Late')) AS attendedCount
        FROM Enrollments e
        JOIN Users u ON u.UserID = e.StudentID
        WHERE e.CourseID = ?
        ORDER BY u.Name ASC
      `)
      .all(cid, cid, cid, cid, cid) as Array<Record<string, unknown>>;

    return {
      ...course,
      students: students.map((s) => {
        const comp = Number(s.completedLessons) || 0;
        const attTotal = Number(s.totalAttendance) || 0;
        const attOk = Number(s.attendedCount) || 0;
        return {
          ...s,
          progressPct: totalLessons > 0 ? Math.round((comp / totalLessons) * 100) : 0,
          attendancePct: attTotal > 0 ? Math.round((attOk / attTotal) * 100) : 100,
        };
      }),
    };
  });

  res.json({ courses: enriched });
});

// F07: Lesson Management
router.get('/courses/:id/lessons', (req: AuthedRequest, res) => {
  const courseId = Number(req.params.id);
  if (!assertCourseOwner(courseId, req.user!.UserID)) {
    res.status(403).json({ error: 'Course not found or not assigned to you.' });
    return;
  }
  const lessons = db
    .prepare('SELECT * FROM Lessons WHERE CourseID = ? ORDER BY OrderIndex ASC, LessonID ASC')
    .all(courseId);
  res.json({ lessons });
});

router.post('/lessons', (req: AuthedRequest, res) => {
  const { courseId, lessonTitle, content, orderIndex, durationMinutes } = req.body as {
    courseId?: number;
    lessonTitle?: string;
    content?: string;
    orderIndex?: number;
    durationMinutes?: number;
  };
  if (!courseId || !lessonTitle?.trim() || !content?.trim()) {
    res.status(400).json({ error: 'Course, lesson title, and content are required.' });
    return;
  }
  if (!assertCourseOwner(Number(courseId), req.user!.UserID)) {
    res.status(403).json({ error: 'You can only add lessons to your assigned courses.' });
    return;
  }

  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(OrderIndex), 0) AS maxOrder FROM Lessons WHERE CourseID = ?')
    .get(Number(courseId)) as { maxOrder: number };

  const result = db
    .prepare(
      'INSERT INTO Lessons (CourseID, LessonTitle, Content, OrderIndex, DurationMinutes) VALUES (?, ?, ?, ?, ?)'
    )
    .run(
      Number(courseId),
      lessonTitle.trim(),
      content.trim(),
      Number(orderIndex) || maxOrderRow.maxOrder + 1,
      Number(durationMinutes) || 30
    );

  // Notify enrolled students
  const enrolled = db
    .prepare('SELECT StudentID FROM Enrollments WHERE CourseID = ?')
    .all(Number(courseId)) as Array<{ StudentID: number }>;
  const course = db.prepare('SELECT CourseName FROM Courses WHERE CourseID = ?').get(Number(courseId)) as {
    CourseName: string;
  };
  for (const s of enrolled) {
    createNotification(s.StudentID, `New lesson "${lessonTitle.trim()}" published in ${course.CourseName}.`);
  }

  const lesson = db.prepare('SELECT * FROM Lessons WHERE LessonID = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ lesson });
});

router.put('/lessons/:id', (req: AuthedRequest, res) => {
  const lessonId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM Lessons WHERE LessonID = ?').get(lessonId) as
    | { LessonID: number; CourseID: number }
    | undefined;
  if (!existing || !assertCourseOwner(existing.CourseID, req.user!.UserID)) {
    res.status(403).json({ error: 'Lesson not found or not in your assigned courses.' });
    return;
  }

  const { lessonTitle, content, orderIndex, durationMinutes } = req.body as {
    lessonTitle?: string;
    content?: string;
    orderIndex?: number;
    durationMinutes?: number;
  };
  if (!lessonTitle?.trim() || !content?.trim()) {
    res.status(400).json({ error: 'Lesson title and content are required.' });
    return;
  }

  db.prepare(
    'UPDATE Lessons SET LessonTitle = ?, Content = ?, OrderIndex = ?, DurationMinutes = ? WHERE LessonID = ?'
  ).run(lessonTitle.trim(), content.trim(), Number(orderIndex) || 1, Number(durationMinutes) || 30, lessonId);

  const lesson = db.prepare('SELECT * FROM Lessons WHERE LessonID = ?').get(lessonId);
  res.json({ lesson });
});

router.patch('/lessons/reorder', (req: AuthedRequest, res) => {
  const { courseId, orderedIds } = req.body as { courseId?: number; orderedIds?: number[] };
  if (!courseId || !Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'courseId and orderedIds array are required.' });
    return;
  }
  if (!assertCourseOwner(Number(courseId), req.user!.UserID)) {
    res.status(403).json({ error: 'Unauthorized course access.' });
    return;
  }

  const stmt = db.prepare('UPDATE Lessons SET OrderIndex = ? WHERE LessonID = ? AND CourseID = ?');
  db.exec('BEGIN');
  try {
    orderedIds.forEach((lid, idx) => {
      stmt.run(idx + 1, Number(lid), Number(courseId));
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  const lessons = db
    .prepare('SELECT * FROM Lessons WHERE CourseID = ? ORDER BY OrderIndex ASC, LessonID ASC')
    .all(Number(courseId));
  res.json({ lessons });
});

router.delete('/lessons/:id', (req: AuthedRequest, res) => {
  const lessonId = Number(req.params.id);
  const existing = db.prepare('SELECT CourseID FROM Lessons WHERE LessonID = ?').get(lessonId) as
    | { CourseID: number }
    | undefined;
  if (!existing || !assertCourseOwner(existing.CourseID, req.user!.UserID)) {
    res.status(403).json({ error: 'Lesson not found or unauthorized.' });
    return;
  }
  db.prepare('DELETE FROM Lessons WHERE LessonID = ?').run(lessonId);
  res.json({ success: true });
});

// F08: Assignments Management
router.get('/assignments', (req: AuthedRequest, res) => {
  const rows = db
    .prepare(`
      SELECT a.*, c.CourseName,
             COUNT(s.SubmissionID) AS SubmissionCount,
             SUM(CASE WHEN s.Status = 'Submitted' THEN 1 ELSE 0 END) AS PendingCount
      FROM Assignments a
      JOIN Courses c ON c.CourseID = a.CourseID
      LEFT JOIN Submissions s ON s.AssignmentID = a.AssignmentID
      WHERE c.InstructorID = ?
      GROUP BY a.AssignmentID
      ORDER BY a.DueDate ASC, a.AssignmentID DESC
    `)
    .all(req.user!.UserID);
  res.json({ assignments: rows });
});

router.post('/assignments', (req: AuthedRequest, res) => {
  const { courseId, title, description, dueDate, maxMarks } = req.body as {
    courseId?: number;
    title?: string;
    description?: string;
    dueDate?: string;
    maxMarks?: number;
  };
  if (!courseId || !title?.trim() || !description?.trim() || !dueDate) {
    res.status(400).json({ error: 'Course, title, description, and due date are required.' });
    return;
  }
  if (!assertCourseOwner(Number(courseId), req.user!.UserID)) {
    res.status(403).json({ error: 'Unauthorized course.' });
    return;
  }

  const result = db
    .prepare('INSERT INTO Assignments (CourseID, Title, Description, DueDate, MaxMarks) VALUES (?, ?, ?, ?, ?)')
    .run(Number(courseId), title.trim(), description.trim(), dueDate, Number(maxMarks) || 100);

  const course = db.prepare('SELECT CourseName FROM Courses WHERE CourseID = ?').get(Number(courseId)) as {
    CourseName: string;
  };
  const enrolled = db
    .prepare('SELECT StudentID FROM Enrollments WHERE CourseID = ?')
    .all(Number(courseId)) as Array<{ StudentID: number }>;
  for (const s of enrolled) {
    createNotification(
      s.StudentID,
      `New assignment "${title.trim()}" posted in ${course.CourseName} (Due ${dueDate}).`
    );
  }

  const assignment = db
    .prepare('SELECT * FROM Assignments WHERE AssignmentID = ?')
    .get(Number(result.lastInsertRowid));
  res.status(201).json({ assignment });
});

router.put('/assignments/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT CourseID FROM Assignments WHERE AssignmentID = ?').get(id) as
    | { CourseID: number }
    | undefined;
  if (!existing || !assertCourseOwner(existing.CourseID, req.user!.UserID)) {
    res.status(403).json({ error: 'Assignment not found or unauthorized.' });
    return;
  }
  const { title, description, dueDate, maxMarks } = req.body as {
    title?: string;
    description?: string;
    dueDate?: string;
    maxMarks?: number;
  };
  if (!title?.trim() || !description?.trim() || !dueDate) {
    res.status(400).json({ error: 'Title, description, and due date are required.' });
    return;
  }
  db.prepare('UPDATE Assignments SET Title = ?, Description = ?, DueDate = ?, MaxMarks = ? WHERE AssignmentID = ?').run(
    title.trim(),
    description.trim(),
    dueDate,
    Number(maxMarks) || 100,
    id
  );
  const assignment = db.prepare('SELECT * FROM Assignments WHERE AssignmentID = ?').get(id);
  res.json({ assignment });
});

router.delete('/assignments/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT CourseID FROM Assignments WHERE AssignmentID = ?').get(id) as
    | { CourseID: number }
    | undefined;
  if (!existing || !assertCourseOwner(existing.CourseID, req.user!.UserID)) {
    res.status(403).json({ error: 'Assignment not found or unauthorized.' });
    return;
  }
  db.prepare('DELETE FROM Assignments WHERE AssignmentID = ?').run(id);
  res.json({ success: true });
});

// Submissions Review (F08 + F10 + F13)
router.get('/submissions', (req: AuthedRequest, res) => {
  const rows = db
    .prepare(`
      SELECT s.*, a.Title AS AssignmentTitle, a.MaxMarks, a.CourseID, c.CourseName,
             u.Name AS StudentName, u.Email AS StudentEmail
      FROM Submissions s
      JOIN Assignments a ON a.AssignmentID = s.AssignmentID
      JOIN Courses c ON c.CourseID = a.CourseID
      JOIN Users u ON u.UserID = s.StudentID
      WHERE c.InstructorID = ?
      ORDER BY CASE WHEN s.Status = 'Submitted' THEN 0 ELSE 1 END, s.SubmissionDate DESC
    `)
    .all(req.user!.UserID);
  res.json({ submissions: rows });
});

router.put('/submissions/:id/review', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const sub = db
    .prepare(`
      SELECT s.SubmissionID, s.StudentID, a.CourseID, a.Title, a.MaxMarks, c.InstructorID
      FROM Submissions s
      JOIN Assignments a ON a.AssignmentID = s.AssignmentID
      JOIN Courses c ON c.CourseID = a.CourseID
      WHERE s.SubmissionID = ?
    `)
    .get(id) as
    | {
        SubmissionID: number;
        StudentID: number;
        CourseID: number;
        Title: string;
        MaxMarks: number;
        InstructorID: number;
      }
    | undefined;

  if (!sub || sub.InstructorID !== req.user!.UserID) {
    res.status(403).json({ error: 'Submission not found or unauthorized.' });
    return;
  }

  const { status, grade, feedback } = req.body as {
    status?: 'Graded' | 'Needs Revision';
    grade?: number;
    feedback?: string;
  };
  const nextStatus = status === 'Needs Revision' ? 'Needs Revision' : 'Graded';
  const numericGrade = grade !== undefined && grade !== null ? Number(grade) : null;

  db.prepare('UPDATE Submissions SET Status = ?, Grade = ?, Feedback = ? WHERE SubmissionID = ?').run(
    nextStatus,
    numericGrade,
    feedback?.trim() ?? '',
    id
  );

  if (nextStatus === 'Graded' && numericGrade !== null && !Number.isNaN(numericGrade)) {
    const existingGrade = db
      .prepare(
        "SELECT GradeID FROM Grades WHERE StudentID = ? AND CourseID = ? AND AssessmentType = 'Assignment' AND AssessmentTitle = ?"
      )
      .get(sub.StudentID, sub.CourseID, sub.Title) as { GradeID: number } | undefined;

    if (existingGrade) {
      db.prepare("UPDATE Grades SET Marks = ?, MaxMarks = ?, GradedAt = datetime('now') WHERE GradeID = ?").run(
        numericGrade,
        sub.MaxMarks,
        existingGrade.GradeID
      );
    } else {
      db.prepare(
        "INSERT INTO Grades (StudentID, CourseID, AssessmentType, AssessmentTitle, Marks, MaxMarks) VALUES (?, ?, 'Assignment', ?, ?, ?)"
      ).run(sub.StudentID, sub.CourseID, sub.Title, numericGrade, sub.MaxMarks);
    }

    createNotification(
      sub.StudentID,
      `Your assignment "${sub.Title}" was graded: ${numericGrade}/${sub.MaxMarks}.`
    );
  } else if (nextStatus === 'Needs Revision') {
    createNotification(
      sub.StudentID,
      `Revision requested on "${sub.Title}". Check instructor feedback and resubmit.`
    );
  }

  const updated = db.prepare('SELECT * FROM Submissions WHERE SubmissionID = ?').get(id);
  res.json({ submission: updated });
});

// F09: Quizzes Management
router.get('/quizzes', (req: AuthedRequest, res) => {
  const quizzes = db
    .prepare(`
      SELECT q.*, c.CourseName,
             COUNT(DISTINCT qq.QuestionID) AS QuestionCount,
             COUNT(DISTINCT qa.AttemptID) AS AttemptCount,
             ROUND(AVG(qa.Score), 1) AS AvgScore
      FROM Quizzes q
      JOIN Courses c ON c.CourseID = q.CourseID
      LEFT JOIN QuizQuestions qq ON qq.QuizID = q.QuizID
      LEFT JOIN QuizAttempts qa ON qa.QuizID = q.QuizID
      WHERE c.InstructorID = ?
      GROUP BY q.QuizID
      ORDER BY q.QuizID DESC
    `)
    .all(req.user!.UserID) as Array<Record<string, unknown>>;

  const enriched = quizzes.map((q) => {
    const questions = db
      .prepare('SELECT * FROM QuizQuestions WHERE QuizID = ? ORDER BY QuestionID ASC')
      .all(Number(q.QuizID))
      .map((qq) => {
        const row = qq as Record<string, unknown>;
        return {
          ...row,
          Options: JSON.parse(String(row.OptionsJson || '[]')),
        };
      });
    return { ...q, questions };
  });

  res.json({ quizzes: enriched });
});

router.post('/quizzes', (req: AuthedRequest, res) => {
  const { courseId, quizTitle, timeLimitMinutes, questions } = req.body as {
    courseId?: number;
    quizTitle?: string;
    timeLimitMinutes?: number;
    questions?: Array<{
      questionText: string;
      options: string[];
      correctIndex: number;
      marks: number;
    }>;
  };

  if (!courseId || !quizTitle?.trim() || !Array.isArray(questions) || questions.length === 0) {
    res.status(400).json({ error: 'Course, quiz title, and at least one question are required.' });
    return;
  }
  if (!assertCourseOwner(Number(courseId), req.user!.UserID)) {
    res.status(403).json({ error: 'Unauthorized course.' });
    return;
  }

  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) || 100;

  db.exec('BEGIN');
  try {
    const result = db
      .prepare('INSERT INTO Quizzes (CourseID, QuizTitle, TotalMarks, TimeLimitMinutes) VALUES (?, ?, ?, ?)')
      .run(Number(courseId), quizTitle.trim(), totalMarks, Number(timeLimitMinutes) || 15);
    const quizId = Number(result.lastInsertRowid);

    const insertQ = db.prepare(
      'INSERT INTO QuizQuestions (QuizID, QuestionText, OptionsJson, CorrectIndex, Marks) VALUES (?, ?, ?, ?, ?)'
    );
    for (const q of questions) {
      insertQ.run(
        quizId,
        q.questionText.trim(),
        JSON.stringify(q.options.map((o) => o.trim())),
        Number(q.correctIndex) || 0,
        Number(q.marks) || 25
      );
    }
    db.exec('COMMIT');

    const course = db.prepare('SELECT CourseName FROM Courses WHERE CourseID = ?').get(Number(courseId)) as {
      CourseName: string;
    };
    const enrolled = db
      .prepare('SELECT StudentID FROM Enrollments WHERE CourseID = ?')
      .all(Number(courseId)) as Array<{ StudentID: number }>;
    for (const s of enrolled) {
      createNotification(s.StudentID, `New quiz "${quizTitle.trim()}" is now available in ${course.CourseName}.`);
    }

    const quiz = db.prepare('SELECT * FROM Quizzes WHERE QuizID = ?').get(quizId);
    res.status(201).json({ quiz });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.delete('/quizzes/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT CourseID FROM Quizzes WHERE QuizID = ?').get(id) as
    | { CourseID: number }
    | undefined;
  if (!existing || !assertCourseOwner(existing.CourseID, req.user!.UserID)) {
    res.status(403).json({ error: 'Quiz not found or unauthorized.' });
    return;
  }
  db.prepare('DELETE FROM Quizzes WHERE QuizID = ?').run(id);
  res.json({ success: true });
});

// F10: Grades Management
router.get('/grades', (req: AuthedRequest, res) => {
  const grades = db
    .prepare(`
      SELECT g.*, u.Name AS StudentName, u.Email AS StudentEmail, c.CourseName
      FROM Grades g
      JOIN Users u ON u.UserID = g.StudentID
      JOIN Courses c ON c.CourseID = g.CourseID
      WHERE c.InstructorID = ?
      ORDER BY g.GradedAt DESC, g.GradeID DESC
    `)
    .all(req.user!.UserID);

  const enrollments = db
    .prepare(`
      SELECT e.StudentID, e.CourseID, u.Name AS StudentName, c.CourseName
      FROM Enrollments e
      JOIN Users u ON u.UserID = e.StudentID
      JOIN Courses c ON c.CourseID = e.CourseID
      WHERE c.InstructorID = ?
      ORDER BY c.CourseName ASC, u.Name ASC
    `)
    .all(req.user!.UserID);

  res.json({ grades, enrollments });
});

router.post('/grades', (req: AuthedRequest, res) => {
  const { studentId, courseId, assessmentType, assessmentTitle, marks, maxMarks } = req.body as {
    studentId?: number;
    courseId?: number;
    assessmentType?: string;
    assessmentTitle?: string;
    marks?: number;
    maxMarks?: number;
  };
  if (!studentId || !courseId || !assessmentType?.trim() || marks === undefined) {
    res.status(400).json({ error: 'Student, course, assessment type, and marks are required.' });
    return;
  }
  if (!assertCourseOwner(Number(courseId), req.user!.UserID)) {
    res.status(403).json({ error: 'Unauthorized course.' });
    return;
  }

  const max = Number(maxMarks) || 100;
  const result = db
    .prepare(
      'INSERT INTO Grades (StudentID, CourseID, AssessmentType, AssessmentTitle, Marks, MaxMarks) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(Number(studentId), Number(courseId), assessmentType.trim(), assessmentTitle?.trim() || assessmentType.trim(), Number(marks), max);

  const course = db.prepare('SELECT CourseName FROM Courses WHERE CourseID = ?').get(Number(courseId)) as {
    CourseName: string;
  };
  createNotification(
    Number(studentId),
    `New grade recorded in ${course.CourseName} (${assessmentTitle?.trim() || assessmentType.trim()}): ${marks}/${max}.`
  );

  const grade = db.prepare('SELECT * FROM Grades WHERE GradeID = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ grade });
});

router.put('/grades/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare(`
      SELECT g.GradeID, c.InstructorID
      FROM Grades g JOIN Courses c ON c.CourseID = g.CourseID
      WHERE g.GradeID = ?
    `)
    .get(id) as { GradeID: number; InstructorID: number } | undefined;

  if (!existing || existing.InstructorID !== req.user!.UserID) {
    res.status(403).json({ error: 'Grade not found or unauthorized.' });
    return;
  }

  const { assessmentType, assessmentTitle, marks, maxMarks } = req.body as {
    assessmentType?: string;
    assessmentTitle?: string;
    marks?: number;
    maxMarks?: number;
  };
  db.prepare(
    "UPDATE Grades SET AssessmentType = ?, AssessmentTitle = ?, Marks = ?, MaxMarks = ?, GradedAt = datetime('now') WHERE GradeID = ?"
  ).run(
    assessmentType?.trim() || 'Participation',
    assessmentTitle?.trim() || 'Assessment',
    Number(marks) || 0,
    Number(maxMarks) || 100,
    id
  );
  const grade = db.prepare('SELECT * FROM Grades WHERE GradeID = ?').get(id);
  res.json({ grade });
});

router.delete('/grades/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare('SELECT g.GradeID, c.InstructorID FROM Grades g JOIN Courses c ON c.CourseID = g.CourseID WHERE g.GradeID = ?')
    .get(id) as { GradeID: number; InstructorID: number } | undefined;
  if (!existing || existing.InstructorID !== req.user!.UserID) {
    res.status(403).json({ error: 'Grade not found or unauthorized.' });
    return;
  }
  db.prepare('DELETE FROM Grades WHERE GradeID = ?').run(id);
  res.json({ success: true });
});

// F11: Attendance Management
router.get('/attendance', (req: AuthedRequest, res) => {
  const courseId = Number(req.query.courseId);
  const date = String(req.query.date || new Date().toISOString().slice(0, 10));

  const courses = db
    .prepare('SELECT CourseID, CourseName FROM Courses WHERE InstructorID = ? ORDER BY CourseID ASC')
    .all(req.user!.UserID) as Array<{ CourseID: number; CourseName: string }>;

  const targetCourseId = courseId && assertCourseOwner(courseId, req.user!.UserID)
    ? courseId
    : courses[0]?.CourseID;

  if (!targetCourseId) {
    res.json({ courses: [], roster: [], history: [], date });
    return;
  }

  const roster = db
    .prepare(`
      SELECT u.UserID AS StudentID, u.Name AS StudentName, u.Email AS StudentEmail,
             att.Status AS Status
      FROM Enrollments e
      JOIN Users u ON u.UserID = e.StudentID
      LEFT JOIN Attendance att ON att.StudentID = u.UserID AND att.CourseID = e.CourseID AND att.Date = ?
      WHERE e.CourseID = ?
      ORDER BY u.Name ASC
    `)
    .all(date, targetCourseId);

  const history = db
    .prepare(`
      SELECT a.AttendanceID, a.Date, a.Status, u.Name AS StudentName, c.CourseName
      FROM Attendance a
      JOIN Users u ON u.UserID = a.StudentID
      JOIN Courses c ON c.CourseID = a.CourseID
      WHERE a.CourseID = ?
      ORDER BY a.Date DESC, u.Name ASC
      LIMIT 40
    `)
    .all(targetCourseId);

  res.json({ courses, selectedCourseId: targetCourseId, date, roster, history });
});

router.post('/attendance', (req: AuthedRequest, res) => {
  const { courseId, date, records } = req.body as {
    courseId?: number;
    date?: string;
    records?: Array<{ studentId: number; status: 'Present' | 'Absent' | 'Late' }>;
  };

  if (!courseId || !date || !Array.isArray(records)) {
    res.status(400).json({ error: 'courseId, date, and records are required.' });
    return;
  }
  if (!assertCourseOwner(Number(courseId), req.user!.UserID)) {
    res.status(403).json({ error: 'Unauthorized course.' });
    return;
  }

  const upsert = db.prepare(`
    INSERT INTO Attendance (StudentID, CourseID, Date, Status)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (StudentID, CourseID, Date) DO UPDATE SET Status = excluded.Status
  `);

  db.exec('BEGIN');
  try {
    for (const r of records) {
      if (['Present', 'Absent', 'Late'].includes(r.status)) {
        upsert.run(Number(r.studentId), Number(courseId), date, r.status);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({ success: true });
});

export default router;

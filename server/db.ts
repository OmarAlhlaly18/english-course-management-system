import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'ecms.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS Users (
      UserID INTEGER PRIMARY KEY AUTOINCREMENT,
      Name TEXT NOT NULL,
      Email TEXT NOT NULL UNIQUE,
      Password TEXT NOT NULL,
      Role TEXT NOT NULL CHECK (Role IN ('Admin', 'Instructor', 'Student')),
      IsActive INTEGER NOT NULL DEFAULT 1,
      CreatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS Levels (
      LevelID INTEGER PRIMARY KEY AUTOINCREMENT,
      LevelName TEXT NOT NULL UNIQUE,
      Description TEXT NOT NULL DEFAULT '',
      SortOrder INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS Courses (
      CourseID INTEGER PRIMARY KEY AUTOINCREMENT,
      CourseName TEXT NOT NULL,
      Description TEXT NOT NULL DEFAULT '',
      LevelID INTEGER NOT NULL,
      InstructorID INTEGER NOT NULL,
      CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (LevelID) REFERENCES Levels(LevelID) ON DELETE RESTRICT,
      FOREIGN KEY (InstructorID) REFERENCES Users(UserID) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS Enrollments (
      EnrollmentID INTEGER PRIMARY KEY AUTOINCREMENT,
      StudentID INTEGER NOT NULL,
      CourseID INTEGER NOT NULL,
      EnrollmentDate TEXT NOT NULL DEFAULT (date('now')),
      UNIQUE (StudentID, CourseID),
      FOREIGN KEY (StudentID) REFERENCES Users(UserID) ON DELETE CASCADE,
      FOREIGN KEY (CourseID) REFERENCES Courses(CourseID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Lessons (
      LessonID INTEGER PRIMARY KEY AUTOINCREMENT,
      CourseID INTEGER NOT NULL,
      LessonTitle TEXT NOT NULL,
      Content TEXT NOT NULL,
      OrderIndex INTEGER NOT NULL DEFAULT 1,
      DurationMinutes INTEGER NOT NULL DEFAULT 30,
      FOREIGN KEY (CourseID) REFERENCES Courses(CourseID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS LessonCompletions (
      CompletionID INTEGER PRIMARY KEY AUTOINCREMENT,
      StudentID INTEGER NOT NULL,
      LessonID INTEGER NOT NULL,
      CompletedAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (StudentID, LessonID),
      FOREIGN KEY (StudentID) REFERENCES Users(UserID) ON DELETE CASCADE,
      FOREIGN KEY (LessonID) REFERENCES Lessons(LessonID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Assignments (
      AssignmentID INTEGER PRIMARY KEY AUTOINCREMENT,
      CourseID INTEGER NOT NULL,
      Title TEXT NOT NULL,
      Description TEXT NOT NULL,
      DueDate TEXT NOT NULL,
      MaxMarks INTEGER NOT NULL DEFAULT 100,
      FOREIGN KEY (CourseID) REFERENCES Courses(CourseID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Submissions (
      SubmissionID INTEGER PRIMARY KEY AUTOINCREMENT,
      AssignmentID INTEGER NOT NULL,
      StudentID INTEGER NOT NULL,
      SubmissionDate TEXT NOT NULL DEFAULT (datetime('now')),
      Status TEXT NOT NULL CHECK (Status IN ('Submitted', 'Graded', 'Needs Revision')) DEFAULT 'Submitted',
      Content TEXT NOT NULL DEFAULT '',
      Feedback TEXT NOT NULL DEFAULT '',
      Grade REAL,
      UNIQUE (AssignmentID, StudentID),
      FOREIGN KEY (AssignmentID) REFERENCES Assignments(AssignmentID) ON DELETE CASCADE,
      FOREIGN KEY (StudentID) REFERENCES Users(UserID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Quizzes (
      QuizID INTEGER PRIMARY KEY AUTOINCREMENT,
      CourseID INTEGER NOT NULL,
      QuizTitle TEXT NOT NULL,
      TotalMarks INTEGER NOT NULL DEFAULT 100,
      TimeLimitMinutes INTEGER NOT NULL DEFAULT 15,
      FOREIGN KEY (CourseID) REFERENCES Courses(CourseID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS QuizQuestions (
      QuestionID INTEGER PRIMARY KEY AUTOINCREMENT,
      QuizID INTEGER NOT NULL,
      QuestionText TEXT NOT NULL,
      OptionsJson TEXT NOT NULL,
      CorrectIndex INTEGER NOT NULL,
      Marks INTEGER NOT NULL DEFAULT 25,
      FOREIGN KEY (QuizID) REFERENCES Quizzes(QuizID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS QuizAttempts (
      AttemptID INTEGER PRIMARY KEY AUTOINCREMENT,
      QuizID INTEGER NOT NULL,
      StudentID INTEGER NOT NULL,
      Score REAL NOT NULL,
      TotalMarks INTEGER NOT NULL,
      AnswersJson TEXT NOT NULL DEFAULT '[]',
      SubmittedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (QuizID) REFERENCES Quizzes(QuizID) ON DELETE CASCADE,
      FOREIGN KEY (StudentID) REFERENCES Users(UserID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Grades (
      GradeID INTEGER PRIMARY KEY AUTOINCREMENT,
      StudentID INTEGER NOT NULL,
      CourseID INTEGER NOT NULL,
      AssessmentType TEXT NOT NULL,
      AssessmentTitle TEXT NOT NULL DEFAULT '',
      Marks REAL NOT NULL,
      MaxMarks REAL NOT NULL DEFAULT 100,
      GradedAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (StudentID) REFERENCES Users(UserID) ON DELETE CASCADE,
      FOREIGN KEY (CourseID) REFERENCES Courses(CourseID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Attendance (
      AttendanceID INTEGER PRIMARY KEY AUTOINCREMENT,
      StudentID INTEGER NOT NULL,
      CourseID INTEGER NOT NULL,
      Date TEXT NOT NULL,
      Status TEXT NOT NULL CHECK (Status IN ('Present', 'Absent', 'Late')),
      UNIQUE (StudentID, CourseID, Date),
      FOREIGN KEY (StudentID) REFERENCES Users(UserID) ON DELETE CASCADE,
      FOREIGN KEY (CourseID) REFERENCES Courses(CourseID) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Notifications (
      NotificationID INTEGER PRIMARY KEY AUTOINCREMENT,
      UserID INTEGER NOT NULL,
      Message TEXT NOT NULL,
      Date TEXT NOT NULL DEFAULT (datetime('now')),
      Status TEXT NOT NULL CHECK (Status IN ('Unread', 'Read')) DEFAULT 'Unread',
      FOREIGN KEY (UserID) REFERENCES Users(UserID) ON DELETE CASCADE
    );
  `);
}

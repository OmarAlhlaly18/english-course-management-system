import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { UserRole } from './lib/api';
import { AppLayout } from './components/AppLayout';
import { LoadingSpinner } from './components/ui';

import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { UsersListPage } from './pages/admin/UsersListPage';
import { UserFormPage } from './pages/admin/UserFormPage';
import { CoursesListPage } from './pages/admin/CoursesListPage';
import { CourseFormPage } from './pages/admin/CourseFormPage';
import { LevelsPage } from './pages/admin/LevelsPage';
import { ReportsPage } from './pages/admin/ReportsPage';

import { InstructorDashboard } from './pages/instructor/InstructorDashboard';
import { InstructorCoursesPage } from './pages/instructor/InstructorCoursesPage';
import { LessonsEditorPage } from './pages/instructor/LessonsEditorPage';
import { AssignmentsPage } from './pages/instructor/AssignmentsPage';
import { SubmissionsReviewPage } from './pages/instructor/SubmissionsReviewPage';
import { QuizzesPage } from './pages/instructor/QuizzesPage';
import { GradesPage } from './pages/instructor/GradesPage';
import { AttendancePage } from './pages/instructor/AttendancePage';

import { StudentDashboard } from './pages/student/StudentDashboard';
import { BrowseCoursesPage } from './pages/student/BrowseCoursesPage';
import { CourseDetailsPage } from './pages/student/CourseDetailsPage';
import { MyAssignmentsPage } from './pages/student/MyAssignmentsPage';
import { TakeQuizPage } from './pages/student/TakeQuizPage';
import { MyGradesPage } from './pages/student/MyGradesPage';
import { ProgressPage } from './pages/student/ProgressPage';
import { NotificationsPage } from './pages/student/NotificationsPage';

function homePathForRole(role: UserRole): string {
  if (role === 'Admin') return '/admin/dashboard';
  if (role === 'Instructor') return '/instructor/dashboard';
  return '/student/dashboard';
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Loading application..." />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homePathForRole(user.Role)} replace />;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Checking session..." />;
  if (user) return <Navigate to={homePathForRole(user.Role)} replace />;
  return <>{children}</>;
}

function RoleGuard({ allowed }: { allowed: UserRole[] }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Verifying permissions..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowed.includes(user.Role)) {
    return <Navigate to={homePathForRole(user.Role)} replace />;
  }
  return <AppLayout />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route
            path="/login"
            element={
              <PublicOnly>
                <LoginPage />
              </PublicOnly>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnly>
                <RegisterPage />
              </PublicOnly>
            }
          />

          {/* Admin Routes */}
          <Route path="/admin" element={<RoleGuard allowed={['Admin']} />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="users" element={<UsersListPage />} />
            <Route path="users/new" element={<UserFormPage />} />
            <Route path="users/:id/edit" element={<UserFormPage />} />
            <Route path="courses" element={<CoursesListPage />} />
            <Route path="courses/new" element={<CourseFormPage />} />
            <Route path="courses/:id/edit" element={<CourseFormPage />} />
            <Route path="levels" element={<LevelsPage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Route>

          {/* Instructor Routes */}
          <Route path="/instructor" element={<RoleGuard allowed={['Instructor']} />}>
            <Route index element={<Navigate to="/instructor/dashboard" replace />} />
            <Route path="dashboard" element={<InstructorDashboard />} />
            <Route path="courses" element={<InstructorCoursesPage />} />
            <Route path="lessons" element={<LessonsEditorPage />} />
            <Route path="assignments" element={<AssignmentsPage />} />
            <Route path="submissions" element={<SubmissionsReviewPage />} />
            <Route path="quizzes" element={<QuizzesPage />} />
            <Route path="grades" element={<GradesPage />} />
            <Route path="attendance" element={<AttendancePage />} />
          </Route>

          {/* Student Routes */}
          <Route path="/student" element={<RoleGuard allowed={['Student']} />}>
            <Route index element={<Navigate to="/student/dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="courses" element={<BrowseCoursesPage />} />
            <Route path="courses/:id" element={<CourseDetailsPage />} />
            <Route path="assignments" element={<MyAssignmentsPage />} />
            <Route path="quizzes" element={<TakeQuizPage />} />
            <Route path="quizzes/:quizId" element={<TakeQuizPage />} />
            <Route path="grades" element={<MyGradesPage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;

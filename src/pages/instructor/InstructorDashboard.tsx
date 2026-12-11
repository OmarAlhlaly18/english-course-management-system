import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, FileCheck2, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, BarChart, Card, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

interface InstructorDashboardData {
  stats: {
    courseCount: number;
    studentCount: number;
    pendingReviews: number;
    averageGradePct: number;
  };
  courses: Array<{
    CourseID: number;
    CourseName: string;
    LevelName: string;
    EnrolledCount: number;
    LessonCount: number;
    AssignmentCount: number;
    QuizCount: number;
  }>;
  pendingSubmissions: Array<{
    SubmissionID: number;
    SubmissionDate: string;
    AssignmentTitle: string;
    CourseName: string;
    StudentName: string;
  }>;
}

export function InstructorDashboard() {
  const [data, setData] = useState<InstructorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<InstructorDashboardData>('/instructor/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <LoadingSpinner label="Loading instructor workspace..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Instructor Dashboard"
        subtitle="Track your assigned English courses, pending student submissions, and class performance."
        action={
          <>
            <Link
              to="/instructor/lessons"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Edit Lessons
            </Link>
            <Link
              to="/instructor/submissions"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Review Submissions ({data.stats.pendingReviews})
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Assigned Courses" value={data.stats.courseCount} icon={BookOpen} tone="indigo" />
        <StatCard label="Active Students" value={data.stats.studentCount} icon={Users} tone="sky" />
        <StatCard
          label="Pending Reviews"
          value={data.stats.pendingReviews}
          hint="Submissions awaiting grading"
          icon={FileCheck2}
          tone="amber"
        />
        <StatCard
          label="Class Avg Grade"
          value={`${data.stats.averageGradePct}%`}
          icon={Award}
          tone="emerald"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Enrollment Across My Courses</h2>
              <p className="text-xs text-slate-500">Students enrolled per assigned course</p>
            </div>
            <Link to="/instructor/courses" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              My Courses →
            </Link>
          </div>
          <BarChart
            data={data.courses.map((c) => ({
              label: c.CourseName,
              value: c.EnrolledCount,
              secondary: `${c.LessonCount} lessons`,
            }))}
            unit=" students"
            barColor="#4f46e5"
          />
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Pending Submissions Queue</h2>
              <p className="text-xs text-slate-500">Work recently submitted by your students</p>
            </div>
            <Link to="/instructor/submissions" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              Review all →
            </Link>
          </div>
          {data.pendingSubmissions.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">All student submissions have been reviewed!</p>
          ) : (
            <div className="space-y-3">
              {data.pendingSubmissions.map((s) => (
                <div
                  key={s.SubmissionID}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{s.AssignmentTitle}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {s.StudentName} • {s.CourseName}
                    </p>
                  </div>
                  <Badge variant="amber">Needs Review</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">My Assigned Courses</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Course</th>
                <th className="px-6 py-3">Level</th>
                <th className="px-6 py-3 text-center">Students</th>
                <th className="px-6 py-3 text-center">Lessons</th>
                <th className="px-6 py-3 text-center">Assignments</th>
                <th className="px-6 py-3 text-center">Quizzes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.courses.map((c) => (
                <tr key={c.CourseID} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5 font-semibold text-slate-900">{c.CourseName}</td>
                  <td className="px-6 py-3.5">
                    <Badge variant="indigo">{c.LevelName}</Badge>
                  </td>
                  <td className="px-6 py-3.5 text-center">{c.EnrolledCount}</td>
                  <td className="px-6 py-3.5 text-center">{c.LessonCount}</td>
                  <td className="px-6 py-3.5 text-center">{c.AssignmentCount}</td>
                  <td className="px-6 py-3.5 text-center">{c.QuizCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

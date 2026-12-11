import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bell, BookOpen, CheckSquare, TrendingUp } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, BarChart, Card, LoadingSpinner, PageHeader, ProgressBar, StatCard } from '../../components/ui';

interface StudentDashboardData {
  stats: {
    enrolledCourses: number;
    overallProgressPct: number;
    overallAvgGrade: number;
    unreadNotifications: number;
  };
  courses: Array<{
    CourseID: number;
    CourseName: string;
    LevelName: string;
    InstructorName: string;
    completedLessons: number;
    totalLessons: number;
    overallPct: number;
  }>;
  upcomingAssignments: Array<{
    AssignmentID: number;
    Title: string;
    DueDate: string;
    CourseName: string;
    SubmissionStatus: string | null;
    Grade: number | null;
    MaxMarks: number;
  }>;
  recentGrades: Array<{
    GradeID: number;
    CourseName: string;
    AssessmentTitle: string;
    AssessmentType: string;
    Marks: number;
    MaxMarks: number;
  }>;
}

export function StudentDashboard() {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<StudentDashboardData>('/student/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <LoadingSpinner label="Loading your learning dashboard..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Dashboard"
        subtitle="Continue your English lessons, submit upcoming assignments, and track your mastery."
        action={
          <>
            <Link
              to="/student/courses"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Browse Courses
            </Link>
            <Link
              to="/student/quizzes"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Take a Quiz
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Enrolled Courses" value={data.stats.enrolledCourses} icon={BookOpen} tone="indigo" />
        <StatCard
          label="Overall Progress"
          value={`${data.stats.overallProgressPct}%`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard label="Average Grade" value={`${data.stats.overallAvgGrade}%`} icon={Award} tone="sky" />
        <StatCard
          label="Unread Alerts"
          value={data.stats.unreadNotifications}
          icon={Bell}
          tone="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">My Active Courses</h2>
            <Link to="/student/progress" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              Detailed progress →
            </Link>
          </div>
          {data.courses.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500">You are not enrolled in any courses yet.</p>
              <Link
                to="/student/courses"
                className="mt-3 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Browse Catalog
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {data.courses.map((c) => (
                <Link
                  key={c.CourseID}
                  to={`/student/courses/${c.CourseID}`}
                  className="block rounded-xl border border-slate-200/80 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/20"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-900">{c.CourseName}</h3>
                      <p className="text-xs text-slate-500">
                        {c.LevelName} • Instructor: {c.InstructorName}
                      </p>
                    </div>
                    <Badge variant="indigo">{c.overallPct}% complete</Badge>
                  </div>
                  <div className="mt-3">
                    <ProgressBar value={c.overallPct} color="indigo" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Course Completion</h2>
            <CheckSquare className="h-4 w-4 text-slate-400" />
          </div>
          {data.courses.length > 0 ? (
            <BarChart
              data={data.courses.map((c) => ({
                label: c.CourseName,
                value: c.overallPct,
                secondary: `${c.completedLessons}/${c.totalLessons} lessons`,
              }))}
              unit="%"
              barColor="#10b981"
            />
          ) : (
            <p className="text-sm text-slate-500">Enroll in a course to see progress charts.</p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Upcoming Assignments</h2>
            <Link to="/student/assignments" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              All assignments →
            </Link>
          </div>
          <div className="space-y-3">
            {data.upcomingAssignments.map((a) => (
              <div
                key={a.AssignmentID}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{a.Title}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {a.CourseName} • Due {a.DueDate}
                  </p>
                </div>
                {a.SubmissionStatus === 'Graded' ? (
                  <Badge variant="emerald">
                    {a.Grade}/{a.MaxMarks}
                  </Badge>
                ) : a.SubmissionStatus === 'Submitted' ? (
                  <Badge variant="sky">Submitted</Badge>
                ) : (
                  <Badge variant="amber">Pending</Badge>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Grades</h2>
            <Link to="/student/grades" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              Gradebook →
            </Link>
          </div>
          <div className="space-y-3">
            {data.recentGrades.map((g) => (
              <div
                key={g.GradeID}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{g.AssessmentTitle}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {g.CourseName} • {g.AssessmentType}
                  </p>
                </div>
                <Badge variant="emerald">
                  {g.Marks}/{g.MaxMarks}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
